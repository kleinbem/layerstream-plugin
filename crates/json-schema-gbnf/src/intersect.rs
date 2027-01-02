//! JSON Schema intersection (`allOf` / `oneOf` branch merging) with bounded complexity budgets.

use std::collections::BTreeSet;

use serde_json::{Map, Value};

use crate::gbnf::{
    extract_explicit_types, extract_literals_if_present, extract_required_list,
    intersect_type_sets, json_values_schema_equal, max_opt, min_opt,
};
use crate::{
    GrammarError, MAX_ARRAY_BOUND, MAX_ENUM_INTERSECT_COMPARISONS, MAX_INTERSECT_DEPTH,
    MAX_INTERSECT_OPS, MAX_STRING_BOUND, Result, SchemaCompiler, has_validation_keys,
    parse_nonneg_bound, validate_supported_keywords,
};

#[derive(Default)]
pub(crate) struct IntersectState {
    depth: usize,
    ops: usize,
    enum_comparisons: usize,
}

impl IntersectState {
    pub(crate) fn charge(&mut self, hint: &str) -> Result<()> {
        self.ops += 1;
        if self.ops > MAX_INTERSECT_OPS {
            bail!(
                "JSON Schema intersection at '{hint}' exceeds complexity budget ({MAX_INTERSECT_OPS})"
            );
        }
        Ok(())
    }

    pub(crate) fn charge_enum_cmp(&mut self, hint: &str) -> Result<()> {
        self.enum_comparisons += 1;
        if self.enum_comparisons > MAX_ENUM_INTERSECT_COMPARISONS {
            bail!(
                "JSON Schema enum intersection at '{hint}' exceeds comparison budget ({MAX_ENUM_INTERSECT_COMPARISONS})"
            );
        }
        Ok(())
    }

    pub(crate) fn enter(&mut self, hint: &str) -> Result<()> {
        self.charge(hint)?;
        if self.depth >= MAX_INTERSECT_DEPTH {
            bail!(
                "JSON Schema intersection depth at '{hint}' exceeds maximum ({MAX_INTERSECT_DEPTH})"
            );
        }
        self.depth += 1;
        Ok(())
    }

    pub(crate) fn exit(&mut self) {
        self.depth = self.depth.saturating_sub(1);
    }
}

impl<'a> SchemaCompiler<'a> {
    pub(crate) fn intersect_schemas(
        &self,
        a: &Value,
        b: &Value,
        hint: &str,
    ) -> Result<Option<Value>> {
        let mut state = IntersectState::default();
        let empty = BTreeSet::new();
        self.intersect_schemas_with_state(a, b, hint, &empty, &empty, &mut state)
    }

    pub(crate) fn intersect_schemas_with_state(
        &self,
        a: &Value,
        b: &Value,
        hint: &str,
        seen_a: &BTreeSet<String>,
        seen_b: &BTreeSet<String>,
        state: &mut IntersectState,
    ) -> Result<Option<Value>> {
        state.enter(hint)?;
        let res = (|| -> Result<Option<Value>> {
            let (da, next_seen_a) = self.deref_shallow_with_ancestry(a, seen_a, state)?;
            let (db, next_seen_b) = self.deref_shallow_with_ancestry(b, seen_b, state)?;
            let (oa, ob) = match (&da, &db) {
                (Value::Bool(false), _) | (_, Value::Bool(false)) => return Ok(None),
                (Value::Bool(true), other) => return Ok(Some(other.clone())),
                (other, Value::Bool(true)) => return Ok(Some(other.clone())),
                (Value::Object(oa), Value::Object(ob)) => (oa, ob),
                _ => bail!("invalid JSON Schema node during intersection at '{hint}'"),
            };
            validate_supported_keywords(oa, hint)?;
            validate_supported_keywords(ob, hint)?;

            // Flatten `allOf` on either side first.
            if let Some(arr) = oa.get("allOf").and_then(Value::as_array) {
                if arr.is_empty() {
                    bail!("JSON Schema 'allOf' at '{hint}' must not be empty");
                }
                let mut base = oa.clone();
                base.remove("allOf");
                let mut cur = if has_validation_keys(&base) {
                    Value::Object(base)
                } else {
                    Value::Bool(true)
                };
                for item in arr {
                    let Some(next) = self.intersect_schemas_with_state(
                        &cur,
                        item,
                        hint,
                        &next_seen_a,
                        &next_seen_a,
                        state,
                    )?
                    else {
                        return Ok(None);
                    };
                    cur = next;
                }
                return self.intersect_schemas_with_state(
                    &cur,
                    &db,
                    hint,
                    &next_seen_a,
                    &next_seen_b,
                    state,
                );
            }
            if let Some(arr) = ob.get("allOf").and_then(Value::as_array) {
                if arr.is_empty() {
                    bail!("JSON Schema 'allOf' at '{hint}' must not be empty");
                }
                let mut base = ob.clone();
                base.remove("allOf");
                let mut cur = if has_validation_keys(&base) {
                    Value::Object(base)
                } else {
                    Value::Bool(true)
                };
                for item in arr {
                    let Some(next) = self.intersect_schemas_with_state(
                        &cur,
                        item,
                        hint,
                        &next_seen_b,
                        &next_seen_b,
                        state,
                    )?
                    else {
                        return Ok(None);
                    };
                    cur = next;
                }
                return self.intersect_schemas_with_state(
                    &da,
                    &cur,
                    hint,
                    &next_seen_a,
                    &next_seen_b,
                    state,
                );
            }

            // Distribute over `anyOf`.
            if let Some(arr) = oa.get("anyOf").and_then(Value::as_array) {
                if arr.is_empty() {
                    bail!("JSON Schema 'anyOf' at '{hint}' must not be empty");
                }
                let mut base = oa.clone();
                base.remove("anyOf");
                let base_val = if has_validation_keys(&base) {
                    Value::Object(base)
                } else {
                    Value::Bool(true)
                };
                let mut out_branches = Vec::new();
                for br in arr {
                    state.charge(hint)?;
                    if let Some(step1) = self.intersect_schemas_with_state(
                        &base_val,
                        br,
                        hint,
                        &next_seen_a,
                        &next_seen_a,
                        state,
                    )? && let Some(step2) = self.intersect_schemas_with_state(
                        &step1,
                        &db,
                        hint,
                        &next_seen_a,
                        &next_seen_b,
                        state,
                    )? {
                        out_branches.push(step2);
                    }
                }
                if out_branches.is_empty() {
                    return Ok(None);
                }
                let mut res = Map::new();
                res.insert("anyOf".to_string(), Value::Array(out_branches));
                return Ok(Some(Value::Object(res)));
            }
            if let Some(arr) = ob.get("anyOf").and_then(Value::as_array) {
                if arr.is_empty() {
                    bail!("JSON Schema 'anyOf' at '{hint}' must not be empty");
                }
                let mut base = ob.clone();
                base.remove("anyOf");
                let base_val = if has_validation_keys(&base) {
                    Value::Object(base)
                } else {
                    Value::Bool(true)
                };
                let mut out_branches = Vec::new();
                for br in arr {
                    state.charge(hint)?;
                    if let Some(step1) = self.intersect_schemas_with_state(
                        &base_val,
                        br,
                        hint,
                        &next_seen_b,
                        &next_seen_b,
                        state,
                    )? && let Some(step2) = self.intersect_schemas_with_state(
                        &da,
                        &step1,
                        hint,
                        &next_seen_a,
                        &next_seen_b,
                        state,
                    )? {
                        out_branches.push(step2);
                    }
                }
                if out_branches.is_empty() {
                    return Ok(None);
                }
                let mut res = Map::new();
                res.insert("anyOf".to_string(), Value::Array(out_branches));
                return Ok(Some(Value::Object(res)));
            }

            // Distribute over `oneOf` (since `(X1 xor X2) and Y == (X1 and Y) xor (X2 and Y)`).
            if let Some(arr) = oa.get("oneOf").and_then(Value::as_array) {
                if arr.is_empty() {
                    bail!("JSON Schema 'oneOf' at '{hint}' must not be empty");
                }
                let mut base = oa.clone();
                base.remove("oneOf");
                let base_val = if has_validation_keys(&base) {
                    Value::Object(base)
                } else {
                    Value::Bool(true)
                };
                let mut out_branches = Vec::new();
                for br in arr {
                    state.charge(hint)?;
                    if let Some(step1) = self.intersect_schemas_with_state(
                        &base_val,
                        br,
                        hint,
                        &next_seen_a,
                        &next_seen_a,
                        state,
                    )? && let Some(step2) = self.intersect_schemas_with_state(
                        &step1,
                        &db,
                        hint,
                        &next_seen_a,
                        &next_seen_b,
                        state,
                    )? {
                        out_branches.push(step2);
                    }
                }
                if out_branches.is_empty() {
                    return Ok(None);
                }
                let mut res = Map::new();
                res.insert("oneOf".to_string(), Value::Array(out_branches));
                return Ok(Some(Value::Object(res)));
            }
            if let Some(arr) = ob.get("oneOf").and_then(Value::as_array) {
                if arr.is_empty() {
                    bail!("JSON Schema 'oneOf' at '{hint}' must not be empty");
                }
                let mut base = ob.clone();
                base.remove("oneOf");
                let base_val = if has_validation_keys(&base) {
                    Value::Object(base)
                } else {
                    Value::Bool(true)
                };
                let mut out_branches = Vec::new();
                for br in arr {
                    state.charge(hint)?;
                    if let Some(step1) = self.intersect_schemas_with_state(
                        &base_val,
                        br,
                        hint,
                        &next_seen_b,
                        &next_seen_b,
                        state,
                    )? && let Some(step2) = self.intersect_schemas_with_state(
                        &da,
                        &step1,
                        hint,
                        &next_seen_a,
                        &next_seen_b,
                        state,
                    )? {
                        out_branches.push(step2);
                    }
                }
                if out_branches.is_empty() {
                    return Ok(None);
                }
                let mut res = Map::new();
                res.insert("oneOf".to_string(), Value::Array(out_branches));
                return Ok(Some(Value::Object(res)));
            }

            let mut merged = Map::new();

            // 1. Intersect `type`.
            let ta = extract_explicit_types(oa, hint)?;
            let tb = extract_explicit_types(ob, hint)?;
            if let Some(types) = intersect_type_sets(ta.as_ref(), tb.as_ref()) {
                if types.is_empty() {
                    return Ok(None);
                }
                if types.len() == 1 {
                    merged.insert("type".to_string(), Value::String(types[0].clone()));
                } else {
                    merged.insert(
                        "type".to_string(),
                        Value::Array(types.into_iter().map(Value::String).collect()),
                    );
                }
            }

            // 2. Intersect `const` / `enum`.
            let lits_a = extract_literals_if_present(oa, hint)?;
            let lits_b = extract_literals_if_present(ob, hint)?;
            match (lits_a, lits_b) {
                (Some(la), Some(lb)) => {
                    let mut common = Vec::new();
                    for x in &la {
                        let mut in_b = false;
                        for y in &lb {
                            state.charge_enum_cmp(hint)?;
                            if json_values_schema_equal(x, y) {
                                in_b = true;
                                break;
                            }
                        }
                        if !in_b {
                            continue;
                        }
                        let mut seen = false;
                        for y in &common {
                            state.charge_enum_cmp(hint)?;
                            if json_values_schema_equal(x, y) {
                                seen = true;
                                break;
                            }
                        }
                        if !seen {
                            common.push(x.clone());
                        }
                    }
                    if common.is_empty() {
                        return Ok(None);
                    }
                    merged.insert("enum".to_string(), Value::Array(common));
                }
                (Some(la), None) => {
                    if la.is_empty() {
                        return Ok(None);
                    }
                    merged.insert("enum".to_string(), Value::Array(la));
                }
                (None, Some(lb)) => {
                    if lb.is_empty() {
                        return Ok(None);
                    }
                    merged.insert("enum".to_string(), Value::Array(lb));
                }
                (None, None) => {}
            }

            // 3. Intersect string length bounds.
            let min_la = parse_nonneg_bound(oa, "minLength", MAX_STRING_BOUND, hint)?;
            let min_lb = parse_nonneg_bound(ob, "minLength", MAX_STRING_BOUND, hint)?;
            if let Some(m) = max_opt(min_la, min_lb) {
                merged.insert("minLength".to_string(), Value::Number((m as u64).into()));
            }
            let max_la = parse_nonneg_bound(oa, "maxLength", MAX_STRING_BOUND, hint)?;
            let max_lb = parse_nonneg_bound(ob, "maxLength", MAX_STRING_BOUND, hint)?;
            if let Some(m) = min_opt(max_la, max_lb) {
                merged.insert("maxLength".to_string(), Value::Number((m as u64).into()));
            }

            // 4. Intersect array bounds, `prefixItems`, and `items`.
            let min_ia = parse_nonneg_bound(oa, "minItems", MAX_ARRAY_BOUND, hint)?;
            let min_ib = parse_nonneg_bound(ob, "minItems", MAX_ARRAY_BOUND, hint)?;
            if let Some(m) = max_opt(min_ia, min_ib) {
                merged.insert("minItems".to_string(), Value::Number((m as u64).into()));
            }
            let max_ia = parse_nonneg_bound(oa, "maxItems", MAX_ARRAY_BOUND, hint)?;
            let max_ib = parse_nonneg_bound(ob, "maxItems", MAX_ARRAY_BOUND, hint)?;
            if let Some(m) = min_opt(max_ia, max_ib) {
                merged.insert("maxItems".to_string(), Value::Number((m as u64).into()));
            }

            let pfx_a = oa.get("prefixItems").and_then(Value::as_array);
            let pfx_b = ob.get("prefixItems").and_then(Value::as_array);
            let items_a = oa.get("items");
            let items_b = ob.get("items");
            let max_pfx = pfx_a.map_or(0, Vec::len).max(pfx_b.map_or(0, Vec::len));
            // Structural children (array elements / object properties) guard `$ref` cycles,
            // so pass empty ancestries while preserving shared `depth` and `ops` budgets.
            let empty_seen = BTreeSet::new();
            if max_pfx > 0 {
                let mut merged_pfx = Vec::with_capacity(max_pfx);
                for idx in 0..max_pfx {
                    let sa = pfx_a
                        .and_then(|p| p.get(idx))
                        .or(items_a)
                        .unwrap_or(&Value::Bool(true));
                    let sb = pfx_b
                        .and_then(|p| p.get(idx))
                        .or(items_b)
                        .unwrap_or(&Value::Bool(true));
                    let cell = self
                        .intersect_schemas_with_state(
                            sa,
                            sb,
                            &format!("{hint}-pfx-{idx}"),
                            &empty_seen,
                            &empty_seen,
                            state,
                        )?
                        .unwrap_or(Value::Bool(false));
                    merged_pfx.push(cell);
                }
                merged.insert("prefixItems".to_string(), Value::Array(merged_pfx));
            }
            match (items_a, items_b) {
                (Some(ia), Some(ib)) => {
                    let cell = self
                        .intersect_schemas_with_state(
                            ia,
                            ib,
                            &format!("{hint}-items"),
                            &empty_seen,
                            &empty_seen,
                            state,
                        )?
                        .unwrap_or(Value::Bool(false));
                    merged.insert("items".to_string(), cell);
                }
                (Some(ia), None) => {
                    merged.insert("items".to_string(), ia.clone());
                }
                (None, Some(ib)) => {
                    merged.insert("items".to_string(), ib.clone());
                }
                (None, None) => {}
            }

            // 5. Intersect object `properties`, `required`, and `additionalProperties`.
            let props_a = oa.get("properties").and_then(Value::as_object);
            let props_b = ob.get("properties").and_then(Value::as_object);
            let addl_a = oa.get("additionalProperties");
            let addl_b = ob.get("additionalProperties");

            if props_a.is_some() || props_b.is_some() {
                let mut all_keys = Vec::new();
                if let Some(pa) = props_a {
                    for k in pa.keys() {
                        all_keys.push(k.clone());
                    }
                }
                if let Some(pb) = props_b {
                    for k in pb.keys() {
                        if !all_keys.contains(k) {
                            all_keys.push(k.clone());
                        }
                    }
                }
                let mut merged_props = Map::new();
                for k in all_keys {
                    let eff_a = props_a
                        .and_then(|p| p.get(&k))
                        .or(addl_a)
                        .unwrap_or(&Value::Bool(true));
                    let eff_b = props_b
                        .and_then(|p| p.get(&k))
                        .or(addl_b)
                        .unwrap_or(&Value::Bool(true));
                    let prop_merged = self
                        .intersect_schemas_with_state(
                            eff_a,
                            eff_b,
                            &format!("{hint}-{k}"),
                            &empty_seen,
                            &empty_seen,
                            state,
                        )?
                        .unwrap_or(Value::Bool(false));
                    merged_props.insert(k, prop_merged);
                }
                merged.insert("properties".to_string(), Value::Object(merged_props));
            }

            match (addl_a, addl_b) {
                (Some(aa), Some(ab)) => {
                    let addl_merged = self
                        .intersect_schemas_with_state(
                            aa,
                            ab,
                            &format!("{hint}-addl"),
                            &empty_seen,
                            &empty_seen,
                            state,
                        )?
                        .unwrap_or(Value::Bool(false));
                    merged.insert("additionalProperties".to_string(), addl_merged);
                }
                (Some(aa), None) => {
                    merged.insert("additionalProperties".to_string(), aa.clone());
                }
                (None, Some(ab)) => {
                    merged.insert("additionalProperties".to_string(), ab.clone());
                }
                (None, None) => {}
            }

            let req_a = extract_required_list(oa, hint)?;
            let req_b = extract_required_list(ob, hint)?;
            if !req_a.is_empty() || !req_b.is_empty() {
                let mut merged_req = req_a;
                for r in req_b {
                    if !merged_req.contains(&r) {
                        merged_req.push(r);
                    }
                }
                merged.insert(
                    "required".to_string(),
                    Value::Array(merged_req.into_iter().map(Value::String).collect()),
                );
            }

            Ok(Some(Value::Object(merged)))
        })();
        state.exit();
        res
    }
}
