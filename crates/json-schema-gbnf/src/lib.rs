//! Pure-Rust JSON Schema & RFC 8259 JSON-object to `llama.cpp` GBNF grammar compiler.
//!
//! Avoids pulling `LLAMA_BUILD_COMMON` into C++ builds while supporting OpenAI
//! `response_format` (`json_object` and `json_schema`) and Pydantic v1/v2 schemas
//! (`$defs`, `definitions`, `$ref`, `anyOf`, `oneOf`, `allOf`, `enum`, `const`,
//! `required`, optional object fields, `additionalProperties`, bounded strings,
//! `prefixItems`, and bounded arrays).

use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write as _;

/// Error returned when a JSON Schema cannot be compiled into a valid GBNF grammar.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[error("{0}")]
pub struct GrammarError(String);

impl From<serde_json::Error> for GrammarError {
    fn from(err: serde_json::Error) -> Self {
        Self(err.to_string())
    }
}

/// Convenience `Result` alias for `json-schema-gbnf`.
pub type Result<T> = std::result::Result<T, GrammarError>;

macro_rules! bail {
    ($($arg:tt)*) => {
        return Err(GrammarError(format!($($arg)*)))
    };
}
use serde_json::{Map, Value};

const MAX_STRING_BOUND: u64 = 4096;
const MAX_ARRAY_BOUND: u64 = 64;
const MAX_COMPILE_DEPTH: usize = 64;
const MAX_GRAMMAR_RULES: usize = 4096;
const MAX_INTERSECT_DEPTH: usize = MAX_COMPILE_DEPTH;
const MAX_INTERSECT_OPS: usize = 2048;
const MAX_ENUM_INTERSECT_COMPARISONS: usize = 65_536;
const MAX_LITERAL_VALIDATE_OPS: usize = 4096;
const MAX_DISJOINT_PAIR_CHECKS: usize = 16_384;

const BASE_PRIMITIVE_RULES: &str = r#"ws ::= ([ \t\n\r])*
json-hex4-bmp ::= [0-9a-ce-fA-CE-F] [0-9a-fA-F]{3} | [dD] [0-7] [0-9a-fA-F]{2}
json-surrogate-pair ::= "\\" "u" [dD] [89aAbB] [0-9a-fA-F]{2} "\\" "u" [dD] [c-fC-F] [0-9a-fA-F]{2}
json-char ::= [^"\\\x7F\x00-\x1F] | "\\" (["\\bfnrt/] | "u" json-hex4-bmp) | json-surrogate-pair
json-string ::= "\"" json-char* "\"" ws
json-int ::= ("-"? ("0" | [1-9] [0-9]*)) ws
json-number ::= ("-"? ("0" | [1-9] [0-9]*)) ("." [0-9]+)? ([eE] [-+]? [0-9]+)? ws
json-nonint-number ::= ("-"? ("0" | [1-9] [0-9]*)) "." [0-9]* [1-9] [0-9]* ws
json-bool ::= ("true" | "false") ws
json-null ::= "null" ws
json-value ::= json-object | json-array | json-string | json-number | json-bool | json-null
json-array ::= "[" ws (json-value ("," ws json-value)*)? "]" ws
json-object ::= "{" ws (json-string ":" ws json-value ("," ws json-string ":" ws json-value)*)? "}" ws
"#;

const ANNOTATION_KEYWORDS: &[&str] = &[
    "$schema",
    "$id",
    "$comment",
    "$defs",
    "definitions",
    "title",
    "description",
    "default",
    "examples",
    "readOnly",
    "writeOnly",
    "deprecated",
];

const UNSUPPORTED_VALIDATION_KEYWORDS: &[&str] = &[
    "$dynamicRef",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "multipleOf",
    "pattern",
    "format",
    "contentEncoding",
    "contentMediaType",
    "contentSchema",
    "uniqueItems",
    "contains",
    "minContains",
    "maxContains",
    "additionalItems",
    "minProperties",
    "maxProperties",
    "patternProperties",
    "propertyNames",
    "dependencies",
    "dependentRequired",
    "dependentSchemas",
    "unevaluatedProperties",
    "unevaluatedItems",
    "not",
    "if",
    "then",
    "else",
];

/// Returns a self-contained GBNF grammar constraining output to a valid JSON object (`{...}`).
#[must_use]
pub fn json_object_gbnf() -> String {
    format!("root ::= ws json-object\n{BASE_PRIMITIVE_RULES}")
}

/// Compiles a JSON Schema (`serde_json::Value`) into a `llama.cpp` GBNF grammar with `root` start rule.
pub fn json_schema_to_gbnf(schema: &Value) -> Result<String> {
    let mut compiler = SchemaCompiler::new(schema)?;
    let Some(root_expr) = compiler.compile_value(schema, "root")? else {
        bail!("JSON Schema rejects all values (unsatisfiable)");
    };
    compiler.check_no_zero_input_cycles(&root_expr)?;
    Ok(compiler.finish(&root_expr))
}

fn is_annotation_key(k: &str) -> bool {
    ANNOTATION_KEYWORDS.contains(&k) || k.starts_with("x-")
}

fn has_validation_keys(obj: &Map<String, Value>) -> bool {
    obj.keys().any(|k| !is_annotation_key(k))
}

fn validate_supported_keywords(obj: &Map<String, Value>, hint: &str) -> Result<()> {
    for k in obj.keys() {
        if UNSUPPORTED_VALIDATION_KEYWORDS.contains(&k.as_str()) {
            bail!("unsupported JSON Schema constraint '{k}' at '{hint}'");
        }
    }
    Ok(())
}

fn parse_nonneg_bound(
    obj: &Map<String, Value>,
    key: &str,
    max_allowed: u64,
    hint: &str,
) -> Result<Option<usize>> {
    let Some(val) = obj.get(key) else {
        return Ok(None);
    };
    let Some(n) = val.as_u64() else {
        bail!("JSON Schema '{key}' at '{hint}' must be a non-negative integer");
    };
    if n > max_allowed {
        bail!(
            "JSON Schema '{key}' ({n}) at '{hint}' exceeds maximum supported GBNF bound ({max_allowed})"
        );
    }
    Ok(Some(n as usize))
}

pub(crate) struct SchemaCompiler<'a> {
    root_doc: &'a Value,
    rules: BTreeMap<String, String>,
    ref_rules: BTreeMap<String, Option<String>>,
    active_refs: BTreeSet<String>,
    counter: usize,
    depth: usize,
    literal_validate_ops: usize,
    disjoint_pair_checks: usize,
}

impl<'a> SchemaCompiler<'a> {
    fn new(root_doc: &'a Value) -> Result<Self> {
        if !root_doc.is_object() && !root_doc.is_boolean() {
            bail!("JSON schema must be a JSON object or boolean");
        }
        Ok(Self {
            root_doc,
            rules: BTreeMap::new(),
            ref_rules: BTreeMap::new(),
            active_refs: BTreeSet::new(),
            counter: 0,
            depth: 0,
            literal_validate_ops: 0,
            disjoint_pair_checks: 0,
        })
    }

    fn check_rule_budget(&self, hint: &str) -> Result<()> {
        if self.rules.len() >= MAX_GRAMMAR_RULES {
            bail!("JSON Schema at '{hint}' exceeds maximum GBNF rule budget ({MAX_GRAMMAR_RULES})");
        }
        Ok(())
    }

    fn fresh_rule_name(&mut self, hint: &str) -> String {
        self.counter += 1;
        let clean: String = hint
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() {
                    c.to_ascii_lowercase()
                } else {
                    '-'
                }
            })
            .collect();
        let trimmed = clean.trim_matches('-');
        let stem = if trimmed.is_empty() { "node" } else { trimmed };
        format!("s-{}-{stem}", self.counter)
    }

    fn insert_rule(&mut self, name: String, expr: String, hint: &str) -> Result<()> {
        if !self.rules.contains_key(&name) && self.rules.len() >= MAX_GRAMMAR_RULES {
            bail!("JSON Schema at '{hint}' exceeds maximum GBNF rule budget ({MAX_GRAMMAR_RULES})");
        }
        self.rules.insert(name, expr);
        Ok(())
    }

    fn add_rule(&mut self, hint: &str, expr: String) -> Result<String> {
        let name = self.fresh_rule_name(hint);
        self.insert_rule(name.clone(), expr, hint)?;
        Ok(name)
    }

    fn charge_disjoint_pair_check(&mut self, hint: &str) -> Result<()> {
        self.disjoint_pair_checks += 1;
        if self.disjoint_pair_checks > MAX_DISJOINT_PAIR_CHECKS {
            bail!(
                "JSON Schema 'oneOf' at '{hint}' exceeds pairwise disjointness complexity budget ({MAX_DISJOINT_PAIR_CHECKS})"
            );
        }
        Ok(())
    }

    fn charge_literal_validate_op(&mut self) -> Result<()> {
        self.literal_validate_ops += 1;
        if self.literal_validate_ops > MAX_LITERAL_VALIDATE_OPS {
            bail!(
                "JSON Schema literal validation exceeds complexity budget ({MAX_LITERAL_VALIDATE_OPS})"
            );
        }
        Ok(())
    }

    fn value_matches_schema(&mut self, val: &Value, schema: &Value, depth: usize) -> Result<bool> {
        self.charge_literal_validate_op()?;
        if depth >= MAX_COMPILE_DEPTH {
            bail!("JSON Schema literal validation depth exceeds maximum ({MAX_COMPILE_DEPTH})");
        }
        match schema {
            Value::Bool(b) => Ok(*b),
            Value::Object(obj) => {
                validate_supported_keywords(obj, "literal")?;
                if let Some(ref_str) = obj.get("$ref").and_then(Value::as_str) {
                    let target = self.resolve_ref(ref_str)?;
                    if !self.value_matches_schema(val, &target, depth + 1)? {
                        return Ok(false);
                    }
                }
                if let Some(c) = obj.get("const")
                    && !json_values_schema_equal(val, c)
                {
                    return Ok(false);
                }
                if let Some(arr) = obj.get("enum").and_then(Value::as_array)
                    && !arr.iter().any(|e| json_values_schema_equal(val, e))
                {
                    return Ok(false);
                }
                if let Some(all_of) = obj.get("allOf").and_then(Value::as_array) {
                    for sub in all_of {
                        if !self.value_matches_schema(val, sub, depth + 1)? {
                            return Ok(false);
                        }
                    }
                }
                if let Some(any_of) = obj.get("anyOf").and_then(Value::as_array) {
                    let mut matched = false;
                    for sub in any_of {
                        if self.value_matches_schema(val, sub, depth + 1)? {
                            matched = true;
                            break;
                        }
                    }
                    if !matched {
                        return Ok(false);
                    }
                }
                if let Some(one_of) = obj.get("oneOf").and_then(Value::as_array) {
                    let mut count = 0usize;
                    for sub in one_of {
                        if self.value_matches_schema(val, sub, depth + 1)? {
                            count += 1;
                        }
                    }
                    if count != 1 {
                        return Ok(false);
                    }
                }
                self.value_matches_object_constraints(val, obj, depth)
            }
            _ => bail!("invalid JSON Schema node in literal validation"),
        }
    }

    fn value_matches_object_constraints(
        &mut self,
        val: &Value,
        obj: &Map<String, Value>,
        depth: usize,
    ) -> Result<bool> {
        self.charge_literal_validate_op()?;
        if !value_matches_local_constraints(val, obj)? {
            return Ok(false);
        }
        match val {
            Value::Array(arr) => {
                let mut prefix_len = 0usize;
                if let Some(pfx) = obj.get("prefixItems").and_then(Value::as_array) {
                    prefix_len = pfx.len();
                    for (idx, sub) in pfx.iter().enumerate() {
                        if let Some(elem) = arr.get(idx)
                            && !self.value_matches_schema(elem, sub, depth + 1)?
                        {
                            return Ok(false);
                        }
                    }
                }
                if let Some(items_schema) = obj.get("items") {
                    for elem in arr.iter().skip(prefix_len) {
                        if !self.value_matches_schema(elem, items_schema, depth + 1)? {
                            return Ok(false);
                        }
                    }
                }
            }
            Value::Object(map) => {
                let props = obj.get("properties").and_then(Value::as_object);
                let addl = obj.get("additionalProperties");
                for (k, v) in map {
                    if let Some(prop_schema) = props.and_then(|p| p.get(k)) {
                        if !self.value_matches_schema(v, prop_schema, depth + 1)? {
                            return Ok(false);
                        }
                    } else if let Some(addl_schema) = addl
                        && !self.value_matches_schema(v, addl_schema, depth + 1)?
                    {
                        return Ok(false);
                    }
                }
            }
            _ => {}
        }
        Ok(true)
    }

    fn finish(self, root_expr: &str) -> String {
        let mut out = String::new();
        let _ = writeln!(&mut out, "root ::= ws {root_expr}");
        for (name, expr) in &self.rules {
            let _ = writeln!(&mut out, "{name} ::= {expr}");
        }
        out.push_str(BASE_PRIMITIVE_RULES);
        out
    }

    fn resolve_ref(&self, reference: &str) -> Result<Value> {
        if reference == "#" {
            let mut root = self.root_doc.clone();
            if let Value::Object(map) = &mut root {
                map.remove("$id");
            }
            return Ok(root);
        }
        let Some(pointer) = reference.strip_prefix("#/") else {
            bail!(
                "unsupported external JSON Schema $ref '{reference}' (only local '#/' refs are supported)"
            );
        };
        let mut cur = self.root_doc;
        for raw_seg in pointer.split('/') {
            let seg = raw_seg.replace("~1", "/").replace("~0", "~");
            cur = match cur {
                Value::Object(map) => map.get(&seg),
                Value::Array(arr) => seg.parse::<usize>().ok().and_then(|idx| arr.get(idx)),
                _ => None,
            }
            .ok_or_else(|| GrammarError(format!("unresolved JSON Schema $ref '{reference}'")))?;
        }
        Ok(cur.clone())
    }

    fn deref_shallow(&self, val: &Value) -> Result<Value> {
        let mut state = IntersectState::default();
        let empty = BTreeSet::new();
        let (v, _) = self.deref_shallow_with_ancestry(val, &empty, &mut state)?;
        Ok(v)
    }

    fn deref_shallow_with_ancestry(
        &self,
        val: &Value,
        ancestry: &BTreeSet<String>,
        state: &mut IntersectState,
    ) -> Result<(Value, BTreeSet<String>)> {
        let mut cur = val.clone();
        let mut seen = ancestry.clone();
        while let Value::Object(obj) = &cur {
            let Some(ref_val) = obj.get("$ref") else {
                break;
            };
            let Some(ref_str) = ref_val.as_str() else {
                bail!("JSON Schema '$ref' must be a string");
            };
            if !seen.insert(ref_str.to_string()) {
                bail!("unguarded recursive JSON Schema $ref cycle at '{ref_str}'");
            }
            let target = self.resolve_ref(ref_str)?;
            let mut sib = obj.clone();
            sib.remove("$ref");
            cur = if has_validation_keys(&sib) {
                // Independent sibling keywords do not inherit the `$ref` target's ancestry,
                // while still sharing the intersection depth/ops budget.
                match self.intersect_schemas_with_state(
                    &target,
                    &Value::Object(sib),
                    "ref",
                    &seen,
                    ancestry,
                    state,
                )? {
                    Some(m) => m,
                    None => return Ok((Value::Bool(false), seen)),
                }
            } else {
                target
            };
        }
        Ok((cur, seen))
    }

    /// Compiles `node`, returning `Ok(None)` when the schema branch is unsatisfiable (`false`).
    /// Detects cycles in emitted rules along paths that can consume zero input characters.
    fn check_no_zero_input_cycles(&self, root_expr: &str) -> Result<()> {
        let mut all_rules = self.rules.clone();
        all_rules.insert("root".to_string(), format!("ws {root_expr}"));

        // 1. Compute nullable rules (`ws` is the only nullable base rule).
        let mut nullable = BTreeSet::new();
        nullable.insert("ws".to_string());
        loop {
            let mut changed = false;
            for (name, expr) in &all_rules {
                if nullable.contains(name) {
                    continue;
                }
                if expr_is_nullable(expr, &nullable) {
                    nullable.insert(name.clone());
                    changed = true;
                }
            }
            if !changed {
                break;
            }
        }

        // 2. Build zero-input transition graph among user rules (`self.rules` + `root`).
        let mut edges: BTreeMap<String, BTreeSet<String>> = BTreeMap::new();
        for (name, expr) in &all_rules {
            let mut out_set = BTreeSet::new();
            collect_zero_input_targets(expr, &all_rules, &nullable, &mut out_set);
            edges.insert(name.clone(), out_set);
        }

        // 3. 3-color DFS from `root` (and all rules) to reject any zero-input cycle.
        let mut state: BTreeMap<String, u8> = BTreeMap::new(); // 0=unvisited, 1=visiting, 2=done
        fn dfs(
            u: &str,
            edges: &BTreeMap<String, BTreeSet<String>>,
            state: &mut BTreeMap<String, u8>,
        ) -> bool {
            state.insert(u.to_string(), 1);
            if let Some(nbrs) = edges.get(u) {
                for v in nbrs {
                    match state.get(v).copied().unwrap_or(0) {
                        1 => return true,
                        0 if dfs(v, edges, state) => return true,
                        _ => {}
                    }
                }
            }
            state.insert(u.to_string(), 2);
            false
        }

        for rule_name in all_rules.keys() {
            if state.get(rule_name).copied().unwrap_or(0) == 0 && dfs(rule_name, &edges, &mut state)
            {
                bail!("unguarded recursive JSON Schema $ref cycle detected in compiled grammar");
            }
        }
        Ok(())
    }
}

mod compile;
mod gbnf;
mod intersect;
use gbnf::{
    collect_zero_input_targets, expr_is_nullable, json_values_schema_equal,
    value_matches_local_constraints,
};
use intersect::IntersectState;

#[cfg(test)]
mod tests;
