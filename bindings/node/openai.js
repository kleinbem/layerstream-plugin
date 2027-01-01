import crypto from "node:crypto";
import { AutoModel } from "./_model.js";
import { ASYNC_DISPOSE, isPlainObject, throwIfAborted } from "./_shared.js";
import native from "./native.js";

function compileResponseFormat(responseFormat) {
  if (responseFormat === undefined || responseFormat === null) {
    return { grammar: undefined, parser: null };
  }

  if (typeof responseFormat === "boolean") {
    return {
      grammar: native.jsonSchemaToGbnf(JSON.stringify(responseFormat)),
      parser: (raw) => JSON.parse(raw),
    };
  }

  // Zod v4 (`toJSONSchema()`) or custom schema object with `.parse(data)` + `.toJSONSchema()`
  if (typeof responseFormat === "object" && typeof responseFormat.toJSONSchema === "function") {
    const schemaObj = responseFormat.toJSONSchema();
    const grammar = native.jsonSchemaToGbnf(JSON.stringify(schemaObj));
    const parser =
      typeof responseFormat.parse === "function"
        ? (raw) => responseFormat.parse(JSON.parse(raw))
        : (raw) => JSON.parse(raw);
    return { grammar, parser };
  }

  if (isPlainObject(responseFormat)) {
    let validator = (raw) => JSON.parse(raw);
    if (responseFormat.type === "json_schema") {
      if (responseFormat.json_schema !== undefined) {
        if (!isPlainObject(responseFormat.json_schema)) {
          throw new TypeError("response_format.json_schema must be an object");
        }
        if (typeof responseFormat.json_schema.parse === "function") {
          const fn = responseFormat.json_schema.parse.bind(responseFormat.json_schema);
          validator = (raw) => fn(JSON.parse(raw));
        }
      } else if (typeof responseFormat.parse === "function") {
        const fn = responseFormat.parse.bind(responseFormat);
        validator = (raw) => fn(JSON.parse(raw));
      }
    }
    let compiled;
    try {
      compiled = native.compileResponseFormat(JSON.stringify(responseFormat), true);
    } catch (err) {
      throw new RangeError(err?.message || String(err));
    }
    return {
      grammar: compiled.grammar ?? undefined,
      parser: compiled.expectsJson ? validator : null,
    };
  }

  throw new TypeError(
    "response_format must be undefined, a response_format object, a JSON Schema, or a schema with toJSONSchema()",
  );
}

class ChatCompletionStream {
  constructor(tokenStream, reqId, created, modelId, structuredJson) {
    this._stream = tokenStream;
    this._id = reqId;
    this._created = created;
    this._modelId = modelId;
    this._structuredJson = Boolean(structuredJson);
    this._tagParser = this._structuredJson ? null : new native.StreamTagParser();
    this._pending = [
      {
        id: reqId,
        object: "chat.completion.chunk",
        created,
        model: modelId,
        choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null, logprobs: null }],
        usage: null,
      },
    ];
    this._finished = false;
    this._closed = false;
  }

  async close() {
    this._closed = true;
    this._finished = true;
    this._pending.length = 0;
    await this._stream.close();
  }

  async [ASYNC_DISPOSE]() {
    await this.close();
  }

  _enqueueDeltas(deltas) {
    if (!deltas || deltas.length === 0) return;
    const chunks = JSON.parse(
      native.buildChatDeltaChunksJson(
        this._id,
        this._created,
        this._modelId,
        JSON.stringify(deltas),
      ),
    );
    for (const chunk of chunks) {
      this._pending.push(chunk);
    }
  }

  [Symbol.asyncIterator]() {
    const innerIter = this._stream[Symbol.asyncIterator]();
    return {
      next: async () => {
        if (this._closed) {
          return { done: true, value: undefined };
        }
        try {
          while (this._pending.length === 0) {
            if (this._closed || this._finished) {
              return { done: true, value: undefined };
            }
            const step = await innerIter.next();
            if (this._closed) {
              this._pending.length = 0;
              return { done: true, value: undefined };
            }
            if (step.done) {
              this._finished = true;
              if (this._tagParser) {
                this._enqueueDeltas(this._tagParser.flush());
              }
              const summary = this._stream.summary;
              this._pending.push(
                JSON.parse(
                  native.buildChatFinalChunkJson(
                    this._id,
                    this._created,
                    this._modelId,
                    Boolean(this._tagParser?.hasToolCalls),
                    summary ? JSON.stringify(summary) : null,
                  ),
                ),
              );
              break;
            }
            const piece = step.value;
            if (!this._tagParser) {
              if (piece) {
                this._pending.push({
                  id: this._id,
                  object: "chat.completion.chunk",
                  created: this._created,
                  model: this._modelId,
                  choices: [
                    { index: 0, delta: { content: piece }, finish_reason: null, logprobs: null },
                  ],
                  usage: null,
                });
              }
            } else {
              this._enqueueDeltas(this._tagParser.push(piece));
            }
          }
          return { done: false, value: this._pending.shift() };
        } catch (err) {
          await this.close();
          throw err;
        }
      },
      return: async () => {
        await this.close();
        return { done: true, value: undefined };
      },
      throw: async (err) => {
        await this.close();
        throw err;
      },
    };
  }
}

class CompletionStream {
  constructor(tokenStream, reqId, created, modelId) {
    this._stream = tokenStream;
    this._id = reqId;
    this._created = created;
    this._modelId = modelId;
    this._finished = false;
    this._closed = false;
  }

  async close() {
    this._closed = true;
    this._finished = true;
    await this._stream.close();
  }

  async [ASYNC_DISPOSE]() {
    await this.close();
  }

  [Symbol.asyncIterator]() {
    const innerIter = this._stream[Symbol.asyncIterator]();
    return {
      next: async () => {
        if (this._closed || this._finished) {
          return { done: true, value: undefined };
        }
        try {
          const step = await innerIter.next();
          if (this._closed) {
            return { done: true, value: undefined };
          }
          if (step.done) {
            this._finished = true;
            const summary = this._stream.summary;
            return {
              done: false,
              value: JSON.parse(
                native.buildTextStreamChunkJson(
                  this._id,
                  this._created,
                  this._modelId,
                  "",
                  true,
                  summary ? JSON.stringify(summary) : null,
                ),
              ),
            };
          }
          return {
            done: false,
            value: JSON.parse(
              native.buildTextStreamChunkJson(
                this._id,
                this._created,
                this._modelId,
                step.value,
                false,
                null,
              ),
            ),
          };
        } catch (err) {
          await this.close();
          throw err;
        }
      },
      return: async () => {
        await this.close();
        return { done: true, value: undefined };
      },
      throw: async (err) => {
        await this.close();
        throw err;
      },
    };
  }
}

class ModelManager {
  constructor(initialModel, openOptions) {
    this._initialModel = initialModel;
    this._initialSpec =
      typeof initialModel === "string" && initialModel.length > 0 ? initialModel : null;
    this._openOptions = openOptions;
    this._models = new Map();
    this._owned = new Set();
    this._loadingModels = new Map();
    this._pendingResolves = new Set();
    this._defaultId = null;
    this._initPromise = null;
    this._cleanupPromise = null;
    this._closed = false;

    if (
      initialModel &&
      typeof initialModel === "object" &&
      typeof initialModel.generate === "function" &&
      typeof initialModel.chat === "function"
    ) {
      const id = initialModel.modelPath || "default";
      this._models.set(id, initialModel);
      this._defaultId = id;
      this._initialModel = null;
    }
  }

  async _ensureInitialLoaded() {
    if (!this._initialModel) return;
    if (!this._initPromise) {
      const spec = this._initialModel;
      for (const [id, eng] of this._models.entries()) {
        if (eng.isLoaded && (id === spec || eng.modelPath === spec)) {
          if (!this._defaultId) {
            this._defaultId = id;
          }
          this._initialModel = null;
          return;
        }
      }
      const p = (async () => {
        try {
          const loaded = await AutoModel.fromPretrained(spec, this._openOptions);
          if (loaded.modelPath) {
            for (const [id, eng] of this._models.entries()) {
              if (eng.isLoaded && eng.modelPath === loaded.modelPath) {
                if (!this._defaultId) {
                  this._defaultId = id;
                }
                this._initialModel = null;
                await loaded.unload();
                return;
              }
            }
          }
          this._models.set(spec, loaded);
          this._owned.add(spec);
          if (!this._defaultId) {
            this._defaultId = spec;
          }
          this._initialModel = null;
        } finally {
          if (this._initPromise === p) {
            this._initPromise = null;
          }
        }
      })();
      this._initPromise = p;
    }
    await this._initPromise;
  }

  async resolve(requestedModel) {
    if (this._closed) {
      throw new Error("OpenAI client is closed");
    }
    const rp = (async () => {
      if (!requestedModel || requestedModel === this._initialModel) {
        await this._ensureInitialLoaded();
        if (this._closed) {
          throw new Error("OpenAI client is closed");
        }
      }
      const key = requestedModel || this._defaultId;
      if (!key) {
        throw new RangeError(
          "No model specified; pass `model` to new OpenAI({ model }) or `create({ model })`",
        );
      }
      const existing = this._models.get(key);
      if (existing?.isLoaded) {
        return { modelId: key, engine: existing };
      }
      if (!existing && this._models.size === 1 && this._defaultId) {
        const def = this._models.get(this._defaultId);
        if (def?.isLoaded && (!requestedModel || requestedModel === def.modelPath)) {
          return { modelId: this._defaultId, engine: def };
        }
      }

      let inFlight = this._loadingModels.get(key);
      if (!inFlight) {
        const p = (async () => {
          try {
            const loaded = await AutoModel.fromPretrained(key, this._openOptions);
            this._models.set(key, loaded);
            this._owned.add(key);
            if (!this._defaultId && !this._initialModel) {
              this._defaultId = key;
            }
            return loaded;
          } finally {
            if (this._loadingModels.get(key) === p) {
              this._loadingModels.delete(key);
            }
          }
        })();
        this._loadingModels.set(key, p);
        inFlight = p;
      }

      const loaded = await inFlight;
      if (this._closed) {
        throw new Error("OpenAI client is closed");
      }
      return { modelId: key, engine: loaded };
    })();
    this._pendingResolves.add(rp);
    try {
      const resolved = await rp;
      if (this._closed) {
        throw new Error("OpenAI client is closed");
      }
      return resolved;
    } finally {
      this._pendingResolves.delete(rp);
    }
  }

  async listModels() {
    if (this._closed) {
      throw new Error("OpenAI client is closed");
    }
    await this._ensureInitialLoaded();
    if (this._closed) {
      throw new Error("OpenAI client is closed");
    }
    const data = [];
    for (const [id, inst] of this._models.entries()) {
      if (inst.isLoaded) {
        data.push({ id, object: "model", created: 0, owned_by: "layerstream" });
      }
    }
    return { object: "list", data };
  }

  async _drainInFlight() {
    while (this._initPromise || this._loadingModels.size > 0 || this._pendingResolves.size > 0) {
      const pending = [
        this._initPromise,
        ...this._loadingModels.values(),
        ...this._pendingResolves,
      ].filter(Boolean);
      await Promise.allSettled(pending);
    }
  }

  async unloadAll({ close = false } = {}) {
    if (close) {
      this._closed = true;
      this._initialModel = null;
    }
    let priorError = null;
    while (this._cleanupPromise) {
      const active = this._cleanupPromise;
      if (!close) {
        return active;
      }
      try {
        await active;
      } catch (err) {
        priorError ??= err;
      }
    }
    const run = this._runUnloadAll();
    this._cleanupPromise = run;
    try {
      await run;
    } finally {
      this._cleanupPromise = null;
    }
    if (priorError) {
      throw priorError;
    }
  }

  async _runUnloadAll() {
    await this._drainInFlight();

    let firstError = null;
    while (this._owned.size > 0) {
      const keys = [...this._owned];
      for (const key of keys) {
        const inst = this._models.get(key);
        this._owned.delete(key);
        if (this._models.get(key) === inst) {
          this._models.delete(key);
        }
        if (this._defaultId === key) {
          this._defaultId = null;
        }
        try {
          if (inst) {
            await inst.unload();
          }
        } catch (err) {
          firstError ??= err;
        }
      }
      await this._drainInFlight();
    }
    if (!this._closed && this._initialSpec && !this._models.has(this._initialSpec)) {
      this._initialModel = this._initialSpec;
    }
    if (firstError) {
      throw firstError;
    }
  }
}

function extractGenOpts(params, defaultMaxTokens, signal, extras) {
  return {
    maxTokens:
      params.max_completion_tokens ??
      params.maxCompletionTokens ??
      params.max_tokens ??
      params.maxTokens ??
      defaultMaxTokens,
    temperature: params.temperature ?? 0.0,
    topP: params.top_p ?? params.topP ?? 0.95,
    minP: params.min_p ?? params.minP ?? 0.0,
    topK: params.top_k ?? params.topK ?? 40,
    repeatPenalty: params.repeat_penalty ?? params.repeatPenalty ?? 1.0,
    frequencyPenalty: params.frequency_penalty ?? params.frequencyPenalty ?? 0.0,
    presencePenalty: params.presence_penalty ?? params.presencePenalty ?? 0.0,
    penaltyLastN: params.penalty_last_n ?? params.penaltyLastN ?? 64,
    seed: params.seed ?? 42,
    stop: params.stop,
    ngramSpeculation: params.ngram_speculation ?? params.ngramSpeculation ?? true,
    maxDraftTokens: params.max_draft_tokens ?? params.maxDraftTokens,
    signal,
    ...extras,
  };
}

class ChatCompletionsResource {
  constructor(mgr) {
    this._mgr = mgr;
  }

  async create(params = {}, callOpts = {}) {
    return this._createInternal(params, callOpts, null);
  }

  async _createInternal(params = {}, callOpts = {}, precompiledFormat = null) {
    const signal = params.signal ?? callOpts?.signal;
    throwIfAborted(signal);

    const { grammar } =
      precompiledFormat ?? compileResponseFormat(params.response_format ?? params.responseFormat);
    throwIfAborted(signal);

    const { modelId, engine } = await this._mgr.resolve(params.model);
    throwIfAborted(signal);

    const reqId = `chatcmpl-ls-${crypto.randomBytes(8).toString("hex")}`;
    const created = Math.floor(Date.now() / 1000);
    const genOpts = extractGenOpts(params, 512, signal, { tools: params.tools, grammar });

    if (params.stream) {
      const tokStream = await engine.chat(params.messages, { ...genOpts, stream: true });
      return new ChatCompletionStream(tokStream, reqId, created, modelId, grammar !== undefined);
    }

    let raw;
    let summary;
    if (typeof engine._chatWithSummary === "function") {
      const out = await engine._chatWithSummary(params.messages, genOpts);
      raw = out.payload;
      summary = out.summary;
    } else {
      raw = await engine.chat(params.messages, { ...genOpts, stream: false });
      summary = engine.lastSummary ?? null;
    }

    return JSON.parse(
      native.buildChatCompletionJson(
        reqId,
        created,
        modelId,
        String(raw),
        grammar !== undefined,
        summary ? JSON.stringify(summary) : null,
      ),
    );
  }

  async parse(params = {}, callOpts = {}) {
    const signal = params.signal ?? callOpts?.signal;
    throwIfAborted(signal);
    const rf = params.response_format ?? params.responseFormat;
    const compiled = compileResponseFormat(rf);
    throwIfAborted(signal);
    const resp = await this._createInternal({ ...params, stream: false }, callOpts, compiled);
    const rawContent = resp.choices[0].message.content ?? "";
    resp.choices[0].message.parsed = compiled.parser ? compiled.parser(rawContent) : null;
    return resp;
  }
}

class CompletionsResource {
  constructor(mgr) {
    this._mgr = mgr;
  }

  async create(params = {}, callOpts = {}) {
    const signal = params.signal ?? callOpts?.signal;
    throwIfAborted(signal);

    const { modelId, engine } = await this._mgr.resolve(params.model);
    throwIfAborted(signal);

    const reqId = `cmpl-ls-${crypto.randomBytes(8).toString("hex")}`;
    const created = Math.floor(Date.now() / 1000);
    const genOpts = extractGenOpts(params, 256, signal, {
      grammar: params.grammar,
      jsonSchema: params.json_schema ?? params.jsonSchema,
    });

    if (params.stream) {
      const tokStream = await engine.generate(params.prompt, { ...genOpts, stream: true });
      return new CompletionStream(tokStream, reqId, created, modelId);
    }

    let text;
    let summary;
    if (typeof engine._generateWithSummary === "function") {
      const out = await engine._generateWithSummary(params.prompt, genOpts);
      text = out.text;
      summary = out.summary;
    } else {
      text = await engine.generate(params.prompt, { ...genOpts, stream: false });
      summary = engine.lastSummary ?? null;
    }

    return JSON.parse(
      native.buildTextCompletionJson(
        reqId,
        created,
        modelId,
        text,
        summary ? JSON.stringify(summary) : null,
      ),
    );
  }
}

class OpenAI {
  constructor(modelOrOptions = undefined, extraOptions = undefined) {
    let initialModel = null;
    let rawOpts = {};
    if (typeof modelOrOptions === "string") {
      initialModel = modelOrOptions;
      rawOpts = isPlainObject(extraOptions) ? { ...extraOptions } : {};
    } else if (
      modelOrOptions &&
      typeof modelOrOptions === "object" &&
      typeof modelOrOptions.generate === "function" &&
      typeof modelOrOptions.chat === "function"
    ) {
      initialModel = modelOrOptions;
      rawOpts = isPlainObject(extraOptions) ? { ...extraOptions } : {};
    } else if (isPlainObject(modelOrOptions)) {
      rawOpts = { ...modelOrOptions };
      initialModel = rawOpts.model ?? null;
      delete rawOpts.model;
    } else if (modelOrOptions !== undefined && modelOrOptions !== null) {
      throw new TypeError(
        "OpenAI constructor expects an options object, model spec string, or AutoModel instance",
      );
    }

    delete rawOpts.apiKey;
    delete rawOpts.api_key;
    delete rawOpts.baseURL;
    delete rawOpts.baseUrl;
    delete rawOpts.base_url;

    this._mgr = new ModelManager(initialModel, rawOpts);
    this.chat = { completions: new ChatCompletionsResource(this._mgr) };
    this.completions = new CompletionsResource(this._mgr);
    this.models = { list: () => this._mgr.listModels() };
  }

  async unload() {
    await this._mgr.unloadAll();
  }

  async close() {
    await this._mgr.unloadAll({ close: true });
  }

  async [ASYNC_DISPOSE]() {
    await this.close();
  }
}

export { ChatCompletionStream, CompletionStream, OpenAI };
export default OpenAI;
