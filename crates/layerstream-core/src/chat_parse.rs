//! Helpers for extracting `<think>...</think>` reasoning blocks and
//! `<tool_call>...</tool_call>` OpenAI tool-call payloads from assistant output.

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::engine::ChatMessage;

/// Canonical OpenAI-compatible incoming chat message normalizer shared across `layerstream-server`,
/// Python bindings, and Node.js bindings.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IncomingChatMessage {
    pub role: String,
    #[serde(default)]
    pub content: Value,
    #[serde(default)]
    pub tool_calls: Option<Vec<Value>>,
    #[serde(default)]
    pub tool_call_id: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
}

impl IncomingChatMessage {
    pub fn to_chat_message(&self) -> Result<ChatMessage, String> {
        let mut text = match &self.content {
            Value::String(s) => s.clone(),
            Value::Array(parts) => {
                let mut texts = Vec::with_capacity(parts.len());
                for part in parts {
                    match part {
                        Value::String(s) => texts.push(s.as_str()),
                        Value::Object(map) => {
                            let kind = map.get("type").and_then(Value::as_str);
                            match kind {
                                Some("text" | "input_text") | None => {
                                    if let Some(t) = map.get("text").and_then(Value::as_str) {
                                        texts.push(t);
                                    } else {
                                        return Err(format!(
                                            "unsupported chat message content part: {part}"
                                        ));
                                    }
                                }
                                Some(other) => {
                                    return Err(format!(
                                        "unsupported multimodal content part type '{other}'; only text content is supported"
                                    ));
                                }
                            }
                        }
                        _ => {
                            return Err(format!(
                                "unsupported chat message content part (expected string or object): {part}"
                            ));
                        }
                    }
                }
                texts.join("\n")
            }
            Value::Null => String::new(),
            other => {
                return Err(format!(
                    "unsupported chat message content value (expected string, array, or null): {other}"
                ));
            }
        };

        // Preserve assistant `tool_calls` across multi-turn agent loops.
        if let Some(calls) = &self.tool_calls
            && !calls.is_empty()
        {
            for call in calls {
                let func = call.get("function").unwrap_or(call);
                let name = func.get("name").and_then(Value::as_str).unwrap_or("");
                let raw_args = func.get("arguments").cloned().unwrap_or(Value::Null);
                let args_val = match raw_args {
                    Value::String(ref s) => {
                        serde_json::from_str::<Value>(s).unwrap_or(Value::String(s.clone()))
                    }
                    other => other,
                };
                if !name.is_empty() {
                    if !text.is_empty() && !text.ends_with('\n') {
                        text.push('\n');
                    }
                    let mut payload = json!({"name": name, "arguments": args_val});
                    if let Some(call_id) = call.get("id").and_then(Value::as_str)
                        && !call_id.is_empty()
                    {
                        payload["id"] = json!(call_id);
                    }
                    text.push_str(&format!("<tool_call>{payload}</tool_call>"));
                }
            }
        }

        // Preserve tool response identity (`tool_call_id` / `name`) for `role: "tool"`.
        if self.role == "tool" {
            let mut prefix = String::new();
            if let Some(name) = &self.name
                && !name.is_empty()
            {
                prefix.push_str(&format!("tool={name} "));
            }
            if let Some(id) = &self.tool_call_id
                && !id.is_empty()
            {
                prefix.push_str(&format!("call_id={id}: "));
            }
            if !prefix.is_empty() {
                text = format!("{prefix}{text}");
            }
        }

        Ok(ChatMessage {
            role: self.role.clone(),
            content: text,
        })
    }
}

/// Injects formatted OpenAI `tools` definitions into the leading system message.
pub fn inject_tools_into_messages(messages: &mut Vec<ChatMessage>, tools: &[Value]) {
    if tools.is_empty() {
        return;
    }
    let tool_prompt = format_tools_system_prompt(tools);
    if let Some(first) = messages.first_mut()
        && first.role == "system"
    {
        if !first.content.is_empty() {
            first.content.push_str("\n\n");
        }
        first.content.push_str(&tool_prompt);
    } else {
        messages.insert(
            0,
            ChatMessage {
                role: "system".to_string(),
                content: tool_prompt,
            },
        );
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OpenAiToolCall {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub function: OpenAiFunctionCall,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OpenAiFunctionCall {
    pub name: String,
    pub arguments: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct ParsedAssistantOutput {
    pub content: String,
    pub reasoning_content: Option<String>,
    pub tool_calls: Vec<OpenAiToolCall>,
}

/// Splits `<think>...</think>` and `<tool_call>...</tool_call>` blocks out of raw assistant text
/// using the exact same single-pass state machine as streaming mode so tags inside JSON tool
/// arguments are never stripped or prematurely terminated.
pub fn parse_assistant_output(raw: &str) -> ParsedAssistantOutput {
    let mut parser = StreamTagParser::new();
    let push_events = parser.push(raw);
    let merge_flush_reasoning = parser.open_think_emitted;
    let flush_events = parser.flush();

    let mut visible = String::with_capacity(raw.len());
    let mut raw_reasoning_blocks: Vec<String> = Vec::new();
    let mut tool_calls = Vec::new();

    for ev in push_events {
        match ev {
            StreamDelta::Content(s) => visible.push_str(&s),
            StreamDelta::Reasoning(s) => raw_reasoning_blocks.push(s),
            StreamDelta::ToolCall {
                id,
                name,
                arguments,
                ..
            } => tool_calls.push(OpenAiToolCall {
                id,
                kind: "function".to_string(),
                function: OpenAiFunctionCall { name, arguments },
            }),
        }
    }
    for ev in flush_events {
        match ev {
            StreamDelta::Content(s) => visible.push_str(&s),
            StreamDelta::Reasoning(s) => {
                if merge_flush_reasoning && let Some(last) = raw_reasoning_blocks.last_mut() {
                    last.push_str(&s);
                } else {
                    raw_reasoning_blocks.push(s);
                }
            }
            StreamDelta::ToolCall {
                id,
                name,
                arguments,
                ..
            } => tool_calls.push(OpenAiToolCall {
                id,
                kind: "function".to_string(),
                function: OpenAiFunctionCall { name, arguments },
            }),
        }
    }

    let reasoning_parts: Vec<&str> = raw_reasoning_blocks
        .iter()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect();

    let reasoning_content = if reasoning_parts.is_empty() {
        None
    } else {
        Some(reasoning_parts.join("\n"))
    };

    ParsedAssistantOutput {
        content: visible.trim().to_string(),
        reasoning_content,
        tool_calls,
    }
}

/// Formats OpenAI `tools` definitions into a concise system instruction block
/// so models emit structured `<tool_call>{"name": ..., "arguments": ...}</tool_call>` payloads.
pub fn format_tools_system_prompt(tools: &[Value]) -> String {
    let mut out = String::from(
        "You have access to the following tools. To call a tool, respond with a \
         <tool_call>{\"name\": \"<tool_name>\", \"arguments\": {...}}</tool_call> block.\n\nTools:\n",
    );
    for tool in tools {
        if let Ok(json) = serde_json::to_string(tool) {
            out.push_str(&json);
            out.push('\n');
        }
    }
    out
}

/// Incremental streaming parser for `<think>...</think>` and `<tool_call>...</tool_call>`
/// blocks that handles tags split arbitrarily across token boundaries.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StreamDelta {
    Content(String),
    Reasoning(String),
    ToolCall {
        index: usize,
        id: String,
        name: String,
        arguments: String,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum TagState {
    Normal,
    InThink,
    InToolCall,
}

#[derive(Debug, Default, Clone)]
struct ToolScanState {
    pos: usize,
    started_json: Option<bool>,
    in_string: bool,
    escape: bool,
    json_invalid: bool,
}

impl ToolScanState {
    fn reset(&mut self) {
        *self = Self::default();
    }

    /// Incrementally scans `buf` from `self.pos` for the closing `</tool_call>` tag outside
    /// valid JSON string literals. Recovers immediately at `</tool_call>` if a raw control
    /// character (such as `\n` or `\r`) or invalid escape breaks a quoted JSON string.
    fn find_close(&mut self, buf: &str) -> Option<usize> {
        const CLOSE: &[u8] = b"</tool_call>";
        let bytes = buf.as_bytes();

        while self.pos < bytes.len() {
            let b = bytes[self.pos];

            if self.started_json.is_none() {
                if b.is_ascii_whitespace() {
                    self.pos += 1;
                    continue;
                }
                self.started_json = Some(b == b'{');
            }

            let plain_scan = self.started_json == Some(false) || self.json_invalid;
            if !plain_scan && self.in_string {
                if self.escape {
                    self.escape = false;
                    if !matches!(
                        b,
                        b'"' | b'\\' | b'/' | b'b' | b'f' | b'n' | b'r' | b't' | b'u'
                    ) {
                        self.json_invalid = true;
                        self.in_string = false;
                        continue;
                    }
                    self.pos += 1;
                    continue;
                }
                if b == b'\\' {
                    self.escape = true;
                    self.pos += 1;
                    continue;
                }
                if b == b'"' {
                    self.in_string = false;
                    self.pos += 1;
                    continue;
                }
                // RFC 8259: raw control characters (< 0x20, including \n and \r) are illegal in
                // JSON strings; mark JSON prefix invalid so `</tool_call>` can recover cleanly.
                if b < 0x20 {
                    self.json_invalid = true;
                    self.in_string = false;
                    continue;
                }
                self.pos += 1;
                continue;
            }

            if !plain_scan && b == b'"' {
                self.in_string = true;
                self.pos += 1;
                continue;
            }

            if b == b'<' {
                let rem = &bytes[self.pos..];
                if rem.starts_with(CLOSE) {
                    return Some(self.pos);
                }
                if CLOSE.starts_with(rem) {
                    // Partial `</tool_call>` suffix at end of buffer; resume from `self.pos` on next push.
                    return None;
                }
            }
            self.pos += 1;
        }
        None
    }
}

pub struct StreamTagParser {
    state: TagState,
    open_think_emitted: bool,
    pending: String,
    tool_buf: String,
    tool_scan: ToolScanState,
    tool_call_count: usize,
}

impl Default for StreamTagParser {
    fn default() -> Self {
        Self::new()
    }
}

impl StreamTagParser {
    pub fn new() -> Self {
        Self {
            state: TagState::Normal,
            open_think_emitted: false,
            pending: String::new(),
            tool_buf: String::new(),
            tool_scan: ToolScanState::default(),
            tool_call_count: 0,
        }
    }

    pub fn has_tool_calls(&self) -> bool {
        self.tool_call_count > 0
    }

    pub fn push(&mut self, piece: &str) -> Vec<StreamDelta> {
        let mut out = Vec::new();
        if !piece.is_empty() {
            self.pending.push_str(piece);
        }

        // Advance `cursor` forward through `self.pending` and compact once at the end of `push`,
        // caching the next `<think>` and `<tool_call>` offsets so multi-tag inputs never rescan.
        let mut cursor = 0usize;
        let mut cached_think: Option<Option<usize>> = None;
        let mut cached_tool: Option<Option<usize>> = None;

        loop {
            match self.state {
                TagState::Normal => {
                    let slice = &self.pending[cursor..];
                    let think_pos = match cached_think {
                        Some(Some(abs)) if abs >= cursor => Some(abs - cursor),
                        Some(None) => None,
                        _ => {
                            let found = slice.find("<think>").map(|rel| cursor + rel);
                            cached_think = Some(found);
                            found.map(|abs| abs - cursor)
                        }
                    };
                    let tool_pos = match cached_tool {
                        Some(Some(abs)) if abs >= cursor => Some(abs - cursor),
                        Some(None) => None,
                        _ => {
                            let found = slice.find("<tool_call>").map(|rel| cursor + rel);
                            cached_tool = Some(found);
                            found.map(|abs| abs - cursor)
                        }
                    };

                    match (think_pos, tool_pos) {
                        (Some(t), Some(c)) if t <= c => {
                            if t > 0 {
                                out.push(StreamDelta::Content(slice[..t].to_string()));
                            }
                            cursor += t + "<think>".len();
                            self.state = TagState::InThink;
                            self.open_think_emitted = false;
                        }
                        (Some(t), None) => {
                            if t > 0 {
                                out.push(StreamDelta::Content(slice[..t].to_string()));
                            }
                            cursor += t + "<think>".len();
                            self.state = TagState::InThink;
                            self.open_think_emitted = false;
                        }
                        (_, Some(c)) => {
                            if c > 0 {
                                out.push(StreamDelta::Content(slice[..c].to_string()));
                            }
                            cursor += c + "<tool_call>".len();
                            self.tool_buf.clear();
                            self.tool_scan.reset();
                            self.state = TagState::InToolCall;
                        }
                        (None, None) => {
                            let hold = partial_tag_suffix(slice, &["<think>", "<tool_call>"]);
                            let emit_len = slice.len() - hold;
                            if emit_len > 0 {
                                out.push(StreamDelta::Content(slice[..emit_len].to_string()));
                                cursor += emit_len;
                            }
                            break;
                        }
                    }
                }
                TagState::InThink => {
                    let slice = &self.pending[cursor..];
                    if let Some(end) = slice.find("</think>") {
                        if end > 0 {
                            out.push(StreamDelta::Reasoning(slice[..end].to_string()));
                        }
                        cursor += end + "</think>".len();
                        self.state = TagState::Normal;
                        self.open_think_emitted = false;
                    } else {
                        let hold = partial_tag_suffix(slice, &["</think>"]);
                        let emit_len = slice.len() - hold;
                        if emit_len > 0 {
                            out.push(StreamDelta::Reasoning(slice[..emit_len].to_string()));
                            cursor += emit_len;
                            self.open_think_emitted = true;
                        }
                        break;
                    }
                }
                TagState::InToolCall => {
                    // Zero-copy fast path when the tool call started in `self.pending`:
                    // scan `&self.pending[cursor..]` directly and only buffer if incomplete.
                    let (raw_body_owned, close_consumed) = if self.tool_buf.is_empty() {
                        let slice = &self.pending[cursor..];
                        if let Some(end) = self.tool_scan.find_close(slice) {
                            (slice[..end].to_string(), end + "</tool_call>".len())
                        } else {
                            self.tool_buf.push_str(slice);
                            cursor = self.pending.len();
                            break;
                        }
                    } else {
                        let prev_len = self.tool_buf.len();
                        let slice = &self.pending[cursor..];
                        if !slice.is_empty() {
                            self.tool_buf.push_str(slice);
                        }
                        if let Some(end) = self.tool_scan.find_close(&self.tool_buf) {
                            let body = self.tool_buf[..end].to_string();
                            let consumed = (end + "</tool_call>".len()).saturating_sub(prev_len);
                            self.tool_buf.clear();
                            (body, consumed)
                        } else {
                            cursor = self.pending.len();
                            break;
                        }
                    };

                    let trimmed_body = raw_body_owned.trim();
                    let decoded =
                        serde_json::from_str::<Value>(trimmed_body)
                            .ok()
                            .and_then(|val| {
                                let name = val.get("name").and_then(Value::as_str)?.to_string();
                                let args_val = val
                                    .get("arguments")
                                    .cloned()
                                    .unwrap_or_else(|| Value::Object(Default::default()));
                                let arguments = match args_val {
                                    Value::String(s) => s,
                                    other => other.to_string(),
                                };
                                Some((name, arguments))
                            });
                    if let Some((name, arguments)) = decoded {
                        let idx = self.tool_call_count;
                        self.tool_call_count += 1;
                        out.push(StreamDelta::ToolCall {
                            index: idx,
                            id: format!("call_ls_{}", idx + 1),
                            name,
                            arguments,
                        });
                    } else {
                        out.push(StreamDelta::Content(format!(
                            "<tool_call>{raw_body_owned}</tool_call>"
                        )));
                    }
                    cursor += close_consumed;
                    self.tool_scan.reset();
                    self.state = TagState::Normal;
                }
            }
        }

        if cursor > 0 {
            if cursor >= self.pending.len() {
                self.pending.clear();
            } else {
                self.pending.drain(..cursor);
            }
        }

        out
    }

    pub fn flush(&mut self) -> Vec<StreamDelta> {
        let mut out = Vec::new();
        let rem = std::mem::take(&mut self.pending);
        match self.state {
            TagState::Normal => {
                if !rem.is_empty() {
                    out.push(StreamDelta::Content(rem));
                }
            }
            TagState::InThink => {
                if !rem.is_empty() {
                    out.push(StreamDelta::Reasoning(rem));
                }
            }
            TagState::InToolCall => {
                let mut unclosed = std::mem::take(&mut self.tool_buf);
                self.tool_scan.reset();
                unclosed.push_str(&rem);
                if !unclosed.is_empty() {
                    out.push(StreamDelta::Content(format!("<tool_call>{unclosed}")));
                } else {
                    out.push(StreamDelta::Content("<tool_call>".to_string()));
                }
            }
        }
        self.state = TagState::Normal;
        self.open_think_emitted = false;
        out
    }
}

/// Returns the byte length of the longest suffix of `s` that is a proper prefix of any tag.
fn partial_tag_suffix(s: &str, tags: &[&str]) -> usize {
    let mut best = 0usize;
    for tag in tags {
        let max_len = (tag.len() - 1).min(s.len());
        for len in (1..=max_len).rev() {
            if len <= best {
                break;
            }
            let start = s.len() - len;
            if s.is_char_boundary(start) && tag.starts_with(&s[start..]) {
                best = len;
                break;
            }
        }
    }
    best
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_reasoning_and_tool_call() {
        let raw = "<think>Need weather.</think>\n<tool_call>{\"name\":\"get_weather\",\"arguments\":{\"city\":\"Vienna\"}}</tool_call>";
        let parsed = parse_assistant_output(raw);
        assert_eq!(parsed.reasoning_content.as_deref(), Some("Need weather."));
        assert_eq!(parsed.tool_calls.len(), 1);
        assert_eq!(parsed.tool_calls[0].function.name, "get_weather");
        assert!(parsed.content.is_empty());
    }

    #[test]
    fn stream_tag_parser_handles_split_tags() {
        let mut parser = StreamTagParser::new();
        let pieces = [
            "Hi ",
            "<th",
            "ink>",
            "reason",
            "ing</th",
            "ink>",
            " ok ",
            "<tool_",
            "call>{\"name\":\"ls\",\"arguments\":{\"path\":\"/tmp\"}}</tool",
            "_call>!",
        ];
        let mut content = String::new();
        let mut reasoning = String::new();
        let mut calls = Vec::new();
        for p in pieces {
            for ev in parser.push(p) {
                match ev {
                    StreamDelta::Content(s) => content.push_str(&s),
                    StreamDelta::Reasoning(s) => reasoning.push_str(&s),
                    StreamDelta::ToolCall {
                        name, arguments, ..
                    } => calls.push((name, arguments)),
                }
            }
        }
        for ev in parser.flush() {
            if let StreamDelta::Content(s) = ev {
                content.push_str(&s);
            }
        }
        assert_eq!(reasoning, "reasoning");
        assert_eq!(content, "Hi  ok !");
        assert_eq!(calls.len(), 1);
        assert_eq!(calls[0].0, "ls");
        assert!(parser.has_tool_calls());
    }

    #[test]
    fn preserves_think_and_close_tags_inside_tool_arguments_in_both_modes() {
        let raw = r#"<tool_call>{"name":"write_note","arguments":{"text":"<think>note</think> and </tool_call> literal"}}</tool_call>done"#;

        let parsed = parse_assistant_output(raw);
        assert!(parsed.reasoning_content.is_none());
        assert_eq!(parsed.content, "done");
        assert_eq!(parsed.tool_calls.len(), 1);
        assert_eq!(parsed.tool_calls[0].function.name, "write_note");
        assert_eq!(
            parsed.tool_calls[0].function.arguments,
            r#"{"text":"<think>note</think> and </tool_call> literal"}"#
        );

        let mut parser = StreamTagParser::new();
        let pieces = [
            "<tool_call>{\"name\":\"write_note\",\"arguments\":{\"text\":\"<think>note</think> and </tool_",
            "call> literal\"}}</tool",
            "_call>done",
        ];
        let mut content = String::new();
        let mut reasoning = String::new();
        let mut calls = Vec::new();
        for p in pieces {
            for ev in parser.push(p) {
                match ev {
                    StreamDelta::Content(s) => content.push_str(&s),
                    StreamDelta::Reasoning(s) => reasoning.push_str(&s),
                    StreamDelta::ToolCall {
                        name, arguments, ..
                    } => calls.push((name, arguments)),
                }
            }
        }
        for ev in parser.flush() {
            if let StreamDelta::Content(s) = ev {
                content.push_str(&s);
            }
        }
        assert!(reasoning.is_empty());
        assert_eq!(content, "done");
        assert_eq!(calls.len(), 1);
        assert_eq!(calls[0].0, "write_note");
        assert_eq!(
            calls[0].1,
            r#"{"text":"<think>note</think> and </tool_call> literal"}"#
        );
    }

    #[test]
    fn malformed_tool_call_preserves_exact_whitespace_and_recovers_after_newline_in_string() {
        let raw = "before <tool_call> {not valid json} </tool_call> mid <tool_call>   </tool_call>";
        let parsed = parse_assistant_output(raw);
        assert!(parsed.tool_calls.is_empty());
        assert_eq!(
            parsed.content,
            "before <tool_call> {not valid json} </tool_call> mid <tool_call>   </tool_call>"
        );

        // Raw newline inside an unclosed JSON string invalidates the JSON prefix; scanner recovers
        // at `</tool_call>` so the trailing `<think>` block is extracted as reasoning.
        let broken_then_think = "<tool_call>{\"name\":\"x\",\"arguments\":\"unclosed\n</tool_call><think>plan</think>answer";
        let p2 = parse_assistant_output(broken_then_think);
        assert_eq!(p2.reasoning_content.as_deref(), Some("plan"));
        assert_eq!(
            p2.content,
            "<tool_call>{\"name\":\"x\",\"arguments\":\"unclosed\n</tool_call>answer"
        );
    }

    #[test]
    fn incoming_chat_message_content_variants_tool_calls_and_tool_role() {
        // Array of strings + text/input_text objects
        let m_arr = IncomingChatMessage {
            role: "user".to_string(),
            content: json!(["line1", {"type": "text", "text": "line2"}, {"type": "input_text", "text": "line3"}]),
            tool_calls: None,
            tool_call_id: None,
            name: None,
        };
        let cm = m_arr.to_chat_message().unwrap();
        assert_eq!(cm.content, "line1\nline2\nline3");

        // Null content + assistant tool_calls (JSON string args + object args + id)
        let m_tc = IncomingChatMessage {
            role: "assistant".to_string(),
            content: Value::Null,
            tool_calls: Some(vec![
                json!({"id": "call_1", "function": {"name": "search", "arguments": "{\"q\":\"rust\"}"}}),
                json!({"function": {"name": "ping", "arguments": {"x": 1}}}),
            ]),
            tool_call_id: None,
            name: None,
        };
        let cm_tc = m_tc.to_chat_message().unwrap();
        assert!(cm_tc.content.contains("<tool_call>"));
        assert!(cm_tc.content.contains("call_1"));
        assert!(cm_tc.content.contains("ping"));

        // Tool role preserves name + tool_call_id prefix
        let m_tool = IncomingChatMessage {
            role: "tool".to_string(),
            content: json!("ok"),
            tool_calls: None,
            tool_call_id: Some("call_1".to_string()),
            name: Some("search".to_string()),
        };
        let cm_tool = m_tool.to_chat_message().unwrap();
        assert_eq!(cm_tool.content, "tool=search call_id=call_1: ok");

        // Error branches: missing text field, unsupported multimodal type, non-object part, scalar content
        for bad in [
            json!([{"type": "text"}]),
            json!([{"type": "image_url", "image_url": {"url": "x"}}]),
            json!([123]),
            json!(42),
        ] {
            let m_bad = IncomingChatMessage {
                role: "user".to_string(),
                content: bad,
                tool_calls: None,
                tool_call_id: None,
                name: None,
            };
            assert!(m_bad.to_chat_message().is_err());
        }

        // inject_tools_into_messages: empty tools is no-op; existing system message is appended
        let mut msgs = vec![ChatMessage {
            role: "system".to_string(),
            content: "You are helpful.".to_string(),
        }];
        inject_tools_into_messages(&mut msgs, &[]);
        assert_eq!(msgs[0].content, "You are helpful.");
        inject_tools_into_messages(
            &mut msgs,
            &[
                json!({"type": "function", "function": {"name": "f", "description": "d", "parameters": {"type": "object"}}}),
            ],
        );
        assert!(msgs[0].content.starts_with("You are helpful.\n\n"));
        assert!(msgs[0].content.contains("f"));
    }

    #[test]
    fn stream_tag_parser_handles_many_and_split_tool_calls_linearly() {
        let mut p = StreamTagParser::new();
        // Split first tool call across the `</tool_call>` boundary, followed by 100 more calls in one push.
        let mut d1 = p.push("<tool_call>{\"name\":\"t0\",\"arguments\":{}}</tool_");
        assert!(d1.is_empty());
        let mut rest = String::from("call>");
        for i in 1..=100 {
            rest.push_str(&format!(
                "<tool_call>{{\"name\":\"t{i}\",\"arguments\":{{\"i\":{i}}}}}</tool_call>"
            ));
        }
        d1.extend(p.push(&rest));
        d1.extend(p.flush());
        assert_eq!(d1.len(), 101);
        for (idx, delta) in d1.iter().enumerate() {
            match delta {
                StreamDelta::ToolCall { name, .. } => assert_eq!(name, &format!("t{idx}")),
                other => panic!("expected ToolCall at {idx}, got {other:?}"),
            }
        }
    }

    #[test]
    fn parse_assistant_output_keeps_unclosed_think_fragments_together() {
        let p = parse_assistant_output("<think>abc </th");
        assert_eq!(p.reasoning_content.as_deref(), Some("abc </th"));
        assert!(p.content.is_empty());

        let distinct = parse_assistant_output("<think>a</think><think>b</think>");
        assert_eq!(distinct.reasoning_content.as_deref(), Some("a\nb"));

        let closed_then_tail_only = parse_assistant_output("<think>a</think><think></th");
        assert_eq!(
            closed_then_tail_only.reasoning_content.as_deref(),
            Some("a\n</th")
        );

        let closed_then_open = parse_assistant_output("<think>a </think><think>b </th");
        assert_eq!(
            closed_then_open.reasoning_content.as_deref(),
            Some("a\nb </th")
        );
    }
}
