//! Core JSON Schema compilation methods (`SchemaCompiler`) emitting GBNF rules.

use std::collections::{BTreeMap, BTreeSet};

use serde_json::{Map, Value};

use crate::gbnf::{
    build_homogeneous_array_expr, extract_pure_literals, extract_required_list,
    gbnf_json_char_excluding, gbnf_json_char_matching, gbnf_json_value_literal, gbnf_string_token,
    is_plain_single_type, json_values_schema_equal, schemas_provably_disjoint,
};
use crate::{
    GrammarError, IntersectState, MAX_ARRAY_BOUND, MAX_COMPILE_DEPTH, MAX_GRAMMAR_RULES,
    MAX_STRING_BOUND, Result, SchemaCompiler, has_validation_keys, parse_nonneg_bound,
    validate_supported_keywords,
};

impl<'a> SchemaCompiler<'a> {
    pub(crate) fn compile_value(&mut self, node: &Value, hint: &str) -> Result<Option<String>> {
        if self.depth >= MAX_COMPILE_DEPTH {
            bail!("JSON Schema nesting depth at '{hint}' exceeds maximum ({MAX_COMPILE_DEPTH})");
        }
        self.check_rule_budget(hint)?;
        self.depth += 1;
        let res = self.compile_value_inner(node, hint);
        self.depth -= 1;
        res
    }

    fn compile_value_inner(&mut self, node: &Value, hint: &str) -> Result<Option<String>> {
        let obj = match node {
            Value::Bool(true) => return Ok(Some("json-value".to_string())),
            Value::Bool(false) => return Ok(None),
            Value::Object(obj) => obj,
            _ => bail!("invalid JSON Schema node at '{hint}': expected object or boolean"),
        };
        validate_supported_keywords(obj, hint)?;
        if self.depth > 1 && obj.contains_key("$id") {
            bail!(
                "unsupported nested JSON Schema '$id' at '{hint}' (embedded subschema base URIs are not supported)"
            );
        }

        if let Some(ref_val) = obj.get("$ref") {
            let Some(ref_str) = ref_val.as_str() else {
                bail!("JSON Schema '$ref' at '{hint}' must be a string");
            };
            let mut sib = obj.clone();
            sib.remove("$ref");
            if !has_validation_keys(&sib) {
                if self.active_refs.contains(ref_str) {
                    bail!("unguarded recursive JSON Schema $ref cycle at '{ref_str}'");
                }
                if let Some(cached) = self.ref_rules.get(ref_str) {
                    return Ok(cached.clone());
                }
                let saved_rules = self.rules.clone();
                let saved_ref_rules = self.ref_rules.clone();
                let target = self.resolve_ref(ref_str)?;
                let rule_name = self.fresh_rule_name(ref_str.rsplit('/').next().unwrap_or("ref"));
                self.ref_rules
                    .insert(ref_str.to_string(), Some(rule_name.clone()));
                self.active_refs.insert(ref_str.to_string());
                let compiled = self.compile_value(&target, &rule_name);
                self.active_refs.remove(ref_str);
                return match compiled? {
                    Some(expr) => {
                        self.insert_rule(rule_name.clone(), expr, hint)?;
                        Ok(Some(rule_name))
                    }
                    None => {
                        self.rules = saved_rules;
                        self.ref_rules = saved_ref_rules;
                        self.ref_rules.insert(ref_str.to_string(), None);
                        Ok(None)
                    }
                };
            }

            if self.active_refs.contains(ref_str) {
                bail!("unguarded recursive JSON Schema $ref cycle at '{ref_str}'");
            }
            let target = self.resolve_ref(ref_str)?;
            let parent_refs = self.active_refs.clone();
            self.active_refs.insert(ref_str.to_string());
            let mut state = IntersectState::default();
            // `target` inherits `self.active_refs` (including `ref_str`), while independent
            // sibling constraints inherit only enclosing `parent_refs`.
            let merged_opt = self.intersect_schemas_with_state(
                &target,
                &Value::Object(sib),
                hint,
                &self.active_refs,
                &parent_refs,
                &mut state,
            )?;
            let res = match merged_opt {
                Some(merged) => self.compile_value(&merged, hint),
                None => Ok(None),
            };
            self.active_refs.remove(ref_str);
            return res;
        }

        if let Some(all_of_val) = obj.get("allOf") {
            let Some(all_of) = all_of_val.as_array() else {
                bail!("JSON Schema 'allOf' at '{hint}' must be an array");
            };
            if all_of.is_empty() {
                bail!("JSON Schema 'allOf' at '{hint}' must not be empty");
            }
            let mut sib = obj.clone();
            sib.remove("allOf");
            let mut acc = if has_validation_keys(&sib) {
                Value::Object(sib)
            } else {
                Value::Bool(true)
            };
            let mut state = IntersectState::default();
            for item in all_of {
                match self.intersect_schemas_with_state(
                    &acc,
                    item,
                    hint,
                    &self.active_refs,
                    &self.active_refs,
                    &mut state,
                )? {
                    Some(next) => acc = next,
                    None => return Ok(None),
                }
            }
            return self.compile_value(&acc, hint);
        }

        if let Some(any_of_val) = obj.get("anyOf") {
            let Some(branches) = any_of_val.as_array() else {
                bail!("JSON Schema 'anyOf' at '{hint}' must be an array");
            };
            if branches.is_empty() {
                bail!("JSON Schema 'anyOf' at '{hint}' must not be empty");
            }
            let mut sib = obj.clone();
            sib.remove("anyOf");
            let has_sib = has_validation_keys(&sib);
            let sib_val = Value::Object(sib);

            let mut alts = Vec::with_capacity(branches.len());
            for (idx, br) in branches.iter().enumerate() {
                let eff_br = if has_sib {
                    match self.intersect_schemas(&sib_val, br, &format!("{hint}-{idx}"))? {
                        Some(m) => m,
                        None => continue,
                    }
                } else {
                    br.clone()
                };
                if let Some(compiled) = self.compile_value(&eff_br, &format!("{hint}-{idx}"))? {
                    alts.push(compiled);
                }
            }
            if alts.is_empty() {
                return Ok(None);
            }
            if alts.len() == 1 {
                return Ok(alts.into_iter().next());
            }
            return Ok(Some(self.add_rule(hint, alts.join(" | "))?));
        }

        if let Some(one_of_val) = obj.get("oneOf") {
            let Some(branches) = one_of_val.as_array() else {
                bail!("JSON Schema 'oneOf' at '{hint}' must be an array");
            };
            if branches.is_empty() {
                bail!("JSON Schema 'oneOf' at '{hint}' must not be empty");
            }
            let mut sib = obj.clone();
            sib.remove("oneOf");
            let has_sib = has_validation_keys(&sib);
            let sib_val = Value::Object(sib);

            let mut eff_branches = Vec::with_capacity(branches.len());
            for (idx, br) in branches.iter().enumerate() {
                let eff_br = if has_sib {
                    match self.intersect_schemas(&sib_val, br, &format!("{hint}-{idx}"))? {
                        Some(m) => m,
                        None => continue,
                    }
                } else {
                    br.clone()
                };
                if !matches!(eff_br, Value::Bool(false)) {
                    eff_branches.push(eff_br);
                }
            }
            return self.compile_one_of(&eff_branches, hint);
        }

        if let Some(const_val) = obj.get("const") {
            if let Some(enum_arr) = obj.get("enum").and_then(Value::as_array)
                && !enum_arr
                    .iter()
                    .any(|e| json_values_schema_equal(e, const_val))
            {
                return Ok(None);
            }
            if !self.value_matches_object_constraints(const_val, obj, 0)? {
                return Ok(None);
            }
            let lit = gbnf_json_value_literal(const_val)?;
            return Ok(Some(format!("{lit} ws")));
        }

        if let Some(enum_val) = obj.get("enum") {
            let Some(enum_arr) = enum_val.as_array() else {
                bail!("JSON Schema 'enum' at '{hint}' must be an array");
            };
            if enum_arr.is_empty() {
                bail!("JSON Schema 'enum' at '{hint}' must not be empty");
            }
            let mut alts = Vec::with_capacity(enum_arr.len());
            for item in enum_arr {
                if self.value_matches_object_constraints(item, obj, 0)? {
                    alts.push(format!("{} ws", gbnf_json_value_literal(item)?));
                }
            }
            if alts.is_empty() {
                return Ok(None);
            }
            return Ok(Some(self.add_rule(hint, alts.join(" | "))?));
        }

        self.compile_object_map(obj, hint)
    }

    fn compile_one_of(&mut self, branches: &[Value], hint: &str) -> Result<Option<String>> {
        if branches.is_empty() {
            return Ok(None);
        }
        if branches.len() == 1 {
            return self.compile_value(&branches[0], hint);
        }

        let mut resolved = Vec::with_capacity(branches.len());
        for br in branches {
            let d = self.deref_shallow(br)?;
            if let Some(obj) = d.as_object() {
                validate_supported_keywords(obj, hint)?;
                if self.depth > 1 && obj.contains_key("$id") {
                    bail!(
                        "unsupported nested JSON Schema '$id' at '{hint}' (embedded subschema base URIs are not supported)"
                    );
                }
            }
            if !matches!(d, Value::Bool(false)) {
                resolved.push((br.clone(), d));
            }
        }
        if resolved.is_empty() {
            return Ok(None);
        }
        if resolved.len() == 1 {
            return self.compile_value(&resolved[0].0, hint);
        }

        // Case 1: All branches are pure literal (`const` / `enum`) sets -> filter each branch
        // by its sibling constraints first, then keep values matching exactly 1 branch.
        if let Some(literal_sets) = resolved
            .iter()
            .map(|(_, d)| extract_pure_literals(d))
            .collect::<Option<Result<Vec<Vec<Value>>>>>()
        {
            let raw_sets = literal_sets?;
            let mut sets = Vec::with_capacity(raw_sets.len());
            for (i, raw_set) in raw_sets.into_iter().enumerate() {
                let mut filtered = Vec::with_capacity(raw_set.len());
                for cand in raw_set {
                    if self.value_matches_schema(&cand, &resolved[i].1, 0)?
                        && !filtered.iter().any(|x| json_values_schema_equal(x, &cand))
                    {
                        filtered.push(cand);
                    }
                }
                sets.push(filtered);
            }
            let mut exclusive = Vec::new();
            for set_i in &sets {
                for cand in set_i {
                    let match_count = sets
                        .iter()
                        .filter(|s| s.iter().any(|x| json_values_schema_equal(x, cand)))
                        .count();
                    if match_count == 1
                        && !exclusive.iter().any(|x| json_values_schema_equal(x, cand))
                    {
                        exclusive.push(cand.clone());
                    }
                }
            }
            if exclusive.is_empty() {
                return Ok(None);
            }
            let mut alts = Vec::with_capacity(exclusive.len());
            for v in &exclusive {
                alts.push(format!("{} ws", gbnf_json_value_literal(v)?));
            }
            return Ok(Some(self.add_rule(hint, alts.join(" | "))?));
        }

        // Case 2: Handle `(plain number XOR plain integer)` -> `json-nonint-number` alongside disjoint branches.
        let mut plain_num_idxs = Vec::new();
        let mut plain_int_idxs = Vec::new();
        for (idx, (_, d)) in resolved.iter().enumerate() {
            if is_plain_single_type(d, "number") {
                plain_num_idxs.push(idx);
            } else if is_plain_single_type(d, "integer") {
                plain_int_idxs.push(idx);
            }
        }
        if plain_num_idxs.len() == 1 && plain_int_idxs.len() == 1 {
            let num_i = plain_num_idxs[0];
            let int_i = plain_int_idxs[0];
            let mut others_disjoint = true;
            for (idx, (_, d)) in resolved.iter().enumerate() {
                if idx == num_i || idx == int_i {
                    continue;
                }
                if !schemas_provably_disjoint(d, &resolved[num_i].1) {
                    others_disjoint = false;
                    break;
                }
            }
            if others_disjoint {
                let mut rem_schemas: Vec<(Value, Value)> = resolved
                    .iter()
                    .enumerate()
                    .filter(|(idx, _)| *idx != num_i && *idx != int_i)
                    .map(|(_, pair)| pair.clone())
                    .collect();
                for i in 0..rem_schemas.len() {
                    for j in (i + 1)..rem_schemas.len() {
                        self.charge_disjoint_pair_check(hint)?;
                        if !schemas_provably_disjoint(&rem_schemas[i].1, &rem_schemas[j].1) {
                            bail!(
                                "JSON Schema 'oneOf' at '{hint}' has overlapping branches that cannot be proven mutually exclusive"
                            );
                        }
                    }
                }
                let mut alts = vec!["json-nonint-number".to_string()];
                for (idx, (orig, _)) in rem_schemas.drain(..).enumerate() {
                    if let Some(r) = self.compile_value(&orig, &format!("{hint}-oneof-{idx}"))? {
                        alts.push(r);
                    }
                }
                return Ok(Some(self.add_rule(hint, alts.join(" | "))?));
            }
        }

        // Case 3: Verify pairwise disjointness across all branches.
        for i in 0..resolved.len() {
            for j in (i + 1)..resolved.len() {
                self.charge_disjoint_pair_check(hint)?;
                if !schemas_provably_disjoint(&resolved[i].1, &resolved[j].1) {
                    bail!(
                        "JSON Schema 'oneOf' at '{hint}' has overlapping branches that cannot be proven mutually exclusive"
                    );
                }
            }
        }

        let mut alts = Vec::with_capacity(resolved.len());
        for (idx, (orig, _)) in resolved.iter().enumerate() {
            if let Some(r) = self.compile_value(orig, &format!("{hint}-{idx}"))? {
                alts.push(r);
            }
        }
        if alts.is_empty() {
            return Ok(None);
        }
        if alts.len() == 1 {
            return Ok(alts.into_iter().next());
        }
        Ok(Some(self.add_rule(hint, alts.join(" | "))?))
    }

    fn compile_object_map(
        &mut self,
        obj: &Map<String, Value>,
        hint: &str,
    ) -> Result<Option<String>> {
        if let Some(type_val) = obj.get("type") {
            match type_val {
                Value::String(t) => return self.compile_single_type(t, obj, hint),
                Value::Array(types) => {
                    if types.is_empty() {
                        bail!("JSON Schema 'type' array at '{hint}' must not be empty");
                    }
                    let mut type_names = Vec::with_capacity(types.len());
                    for tv in types {
                        let Some(ts) = tv.as_str() else {
                            bail!("JSON Schema 'type' array elements must be strings");
                        };
                        if !type_names.contains(&ts) {
                            type_names.push(ts);
                        }
                    }
                    if type_names.contains(&"number") && type_names.contains(&"integer") {
                        type_names.retain(|&t| t != "integer");
                    }
                    let mut alts = Vec::with_capacity(type_names.len());
                    for ts in type_names {
                        if let Some(r) = self.compile_single_type(ts, obj, hint)? {
                            alts.push(r);
                        }
                    }
                    if alts.is_empty() {
                        return Ok(None);
                    }
                    if alts.len() == 1 {
                        return Ok(alts.into_iter().next());
                    }
                    return Ok(Some(self.add_rule(hint, alts.join(" | "))?));
                }
                _ => bail!("JSON Schema 'type' at '{hint}' must be a string or array of strings"),
            }
        }

        let has_obj = obj.contains_key("properties")
            || obj.contains_key("additionalProperties")
            || obj.contains_key("required");
        let has_arr = obj.contains_key("items")
            || obj.contains_key("prefixItems")
            || obj.contains_key("minItems")
            || obj.contains_key("maxItems");
        let has_str = obj.contains_key("minLength") || obj.contains_key("maxLength");

        // When `type` is omitted, type-specific constraints apply only to instances of that type
        // while all other JSON value types remain permitted.
        if has_obj || has_arr || has_str {
            let mut alts = Vec::with_capacity(6);
            if has_obj {
                if let Some(r) = self.compile_object(obj, &format!("{hint}-obj"))? {
                    alts.push(r);
                }
            } else {
                alts.push("json-object".to_string());
            }
            if has_arr {
                if let Some(r) = self.compile_array(obj, &format!("{hint}-arr"))? {
                    alts.push(r);
                }
            } else {
                alts.push("json-array".to_string());
            }
            if has_str {
                if let Some(r) = self.compile_string(obj, &format!("{hint}-str"))? {
                    alts.push(r);
                }
            } else {
                alts.push("json-string".to_string());
            }
            alts.push("json-number".to_string());
            alts.push("json-bool".to_string());
            alts.push("json-null".to_string());
            return Ok(Some(self.add_rule(hint, alts.join(" | "))?));
        }

        Ok(Some("json-value".to_string()))
    }

    fn compile_single_type(
        &mut self,
        t: &str,
        obj: &Map<String, Value>,
        hint: &str,
    ) -> Result<Option<String>> {
        match t {
            "string" => self.compile_string(obj, hint),
            "integer" => Ok(Some("json-int".to_string())),
            "number" => Ok(Some("json-number".to_string())),
            "boolean" => Ok(Some("json-bool".to_string())),
            "null" => Ok(Some("json-null".to_string())),
            "array" => self.compile_array(obj, hint),
            "object" => self.compile_object(obj, hint),
            other => bail!("unsupported JSON Schema type '{other}' at '{hint}'"),
        }
    }

    fn compile_string(&mut self, obj: &Map<String, Value>, hint: &str) -> Result<Option<String>> {
        let min_len = parse_nonneg_bound(obj, "minLength", MAX_STRING_BOUND, hint)?.unwrap_or(0);
        let max_len = parse_nonneg_bound(obj, "maxLength", MAX_STRING_BOUND, hint)?;
        if min_len == 0 && max_len.is_none() {
            return Ok(Some("json-string".to_string()));
        }
        if let Some(max_n) = max_len
            && max_n < min_len
        {
            return Ok(None);
        }
        let expr = match (min_len, max_len) {
            (_, Some(0)) => "\"\\\"\" \"\\\"\" ws".to_string(),
            (m, None) => format!("\"\\\"\" json-char{{{m},}} \"\\\"\" ws"),
            (m, Some(n)) if m == n => format!("\"\\\"\" json-char{{{m}}} \"\\\"\" ws"),
            (m, Some(n)) => format!("\"\\\"\" json-char{{{m},{n}}} \"\\\"\" ws"),
        };
        Ok(Some(self.add_rule(hint, expr)?))
    }

    fn compile_array(&mut self, obj: &Map<String, Value>, hint: &str) -> Result<Option<String>> {
        let saved_unguarded = std::mem::take(&mut self.active_refs);
        let res = self.compile_array_inner(obj, hint);
        self.active_refs = saved_unguarded;
        res
    }

    fn compile_array_inner(
        &mut self,
        obj: &Map<String, Value>,
        hint: &str,
    ) -> Result<Option<String>> {
        let min_items = parse_nonneg_bound(obj, "minItems", MAX_ARRAY_BOUND, hint)?.unwrap_or(0);
        let max_items = parse_nonneg_bound(obj, "maxItems", MAX_ARRAY_BOUND, hint)?;
        if let Some(max_n) = max_items
            && max_n < min_items
        {
            return Ok(None);
        }

        if let Some(pfx_val) = obj.get("prefixItems") {
            let Some(prefix_items) = pfx_val.as_array() else {
                bail!("JSON Schema 'prefixItems' at '{hint}' must be an array");
            };
            if prefix_items.len() > MAX_ARRAY_BOUND as usize {
                bail!(
                    "JSON Schema 'prefixItems' ({}) at '{hint}' exceeds maximum supported bound ({MAX_ARRAY_BOUND})",
                    prefix_items.len()
                );
            }
            if max_items == Some(0) {
                return Ok(Some(self.add_rule(hint, "\"[\" ws \"]\" ws".to_string())?));
            }

            let mut eff_max = max_items;
            let mut compiled_prefix = Vec::with_capacity(prefix_items.len());
            for (idx, item) in prefix_items.iter().enumerate() {
                if eff_max.is_some_and(|m| idx >= m) {
                    break;
                }
                match self.compile_value(item, &format!("{hint}-tuple-{idx}"))? {
                    Some(rule) => compiled_prefix.push(rule),
                    None => {
                        eff_max = Some(eff_max.map_or(idx, |m| m.min(idx)));
                        break;
                    }
                }
            }

            let p_len = compiled_prefix.len();
            let tail_item = if eff_max.is_some_and(|m| m <= p_len) {
                None
            } else {
                match obj.get("items") {
                    Some(s) => match self.compile_value(s, &format!("{hint}-tail-item"))? {
                        Some(r) => Some(r),
                        None => {
                            eff_max = Some(eff_max.map_or(p_len, |m| m.min(p_len)));
                            None
                        }
                    },
                    None => Some("json-value".to_string()),
                }
            };

            if let Some(em) = eff_max
                && em < min_items
            {
                return Ok(None);
            }

            if p_len == 0 {
                let Some(t_expr) = tail_item else {
                    return Ok(Some(self.add_rule(hint, "\"[\" ws \"]\" ws".to_string())?));
                };
                let expr = build_homogeneous_array_expr(&t_expr, min_items, eff_max);
                return Ok(Some(self.add_rule(hint, expr)?));
            }

            let after_prefix = match (&tail_item, eff_max) {
                (Some(t), None) => format!(" (\",\" ws {t})*"),
                (Some(t), Some(em)) if em > p_len => {
                    let rem = em - p_len;
                    format!(" (\",\" ws {t}){{0,{rem}}}")
                }
                _ => String::new(),
            };

            let expr = if min_items <= p_len {
                let mut acc = after_prefix;
                for idx in (min_items..p_len).rev() {
                    let rule = &compiled_prefix[idx];
                    if idx == 0 {
                        acc = format!("({rule}{acc})?");
                    } else {
                        acc = format!(" (\",\" ws {rule}{acc})?");
                    }
                }
                if min_items == 0 {
                    format!("\"[\" ws {acc} \"]\" ws")
                } else {
                    let req_head = compiled_prefix[..min_items].join(" \",\" ws ");
                    format!("\"[\" ws {req_head}{acc} \"]\" ws")
                }
            } else {
                // `min_items > p_len`: all prefix items plus `min_items - p_len` tail items are mandatory.
                let t = tail_item.expect("tail_item guaranteed when min_items > p_len");
                let req_head = compiled_prefix.join(" \",\" ws ");
                let extra_req = min_items - p_len;
                let extra_opt = match eff_max {
                    None => format!(" (\",\" ws {t})*"),
                    Some(em) if em > min_items => {
                        let rem = em - min_items;
                        format!(" (\",\" ws {t}){{0,{rem}}}")
                    }
                    _ => String::new(),
                };
                format!("\"[\" ws {req_head} (\",\" ws {t}){{{extra_req}}}{extra_opt} \"]\" ws")
            };

            return Ok(Some(self.add_rule(hint, expr)?));
        }

        if max_items == Some(0) {
            return Ok(Some(self.add_rule(hint, "\"[\" ws \"]\" ws".to_string())?));
        }

        let item_opt = match obj.get("items") {
            Some(item_schema) => self.compile_value(item_schema, &format!("{hint}-item"))?,
            None => Some("json-value".to_string()),
        };

        let Some(item_expr) = item_opt else {
            return if min_items == 0 {
                Ok(Some(self.add_rule(hint, "\"[\" ws \"]\" ws".to_string())?))
            } else {
                Ok(None)
            };
        };

        let expr = build_homogeneous_array_expr(&item_expr, min_items, max_items);
        Ok(Some(self.add_rule(hint, expr)?))
    }

    fn compile_object(&mut self, obj: &Map<String, Value>, hint: &str) -> Result<Option<String>> {
        let saved_unguarded = std::mem::take(&mut self.active_refs);
        let res = self.compile_object_inner(obj, hint);
        self.active_refs = saved_unguarded;
        res
    }

    fn compile_object_inner(
        &mut self,
        obj: &Map<String, Value>,
        hint: &str,
    ) -> Result<Option<String>> {
        let props_opt = match obj.get("properties") {
            None => None,
            Some(v) => Some(v.as_object().ok_or_else(|| {
                GrammarError(format!(
                    "JSON Schema 'properties' at '{hint}' must be an object"
                ))
            })?),
        };
        let required_list = extract_required_list(obj, hint)?;
        let required_set: BTreeSet<&str> = required_list.iter().map(String::as_str).collect();
        let addl = obj.get("additionalProperties");

        // Fast paths when neither `properties` nor `required` constrains named keys.
        if props_opt.is_none() && required_list.is_empty() {
            return match addl {
                None | Some(Value::Bool(true)) => Ok(Some("json-object".to_string())),
                Some(Value::Bool(false)) => {
                    Ok(Some(self.add_rule(hint, "\"{\" ws \"}\" ws".to_string())?))
                }
                Some(schema_val @ Value::Object(_)) => {
                    match self.compile_value(schema_val, &format!("{hint}-addl-val"))? {
                        Some(val_expr) => {
                            let kv = format!("json-string \":\" ws {val_expr}");
                            let kv_rule = self.add_rule(&format!("{hint}-addl"), kv)?;
                            let map_expr =
                                format!("\"{{\" ws ({kv_rule} (\",\" ws {kv_rule})*)? \"}}\" ws");
                            Ok(Some(self.add_rule(hint, map_expr)?))
                        }
                        None => Ok(Some(self.add_rule(hint, "\"{\" ws \"}\" ws".to_string())?)),
                    }
                }
                Some(_) => bail!("invalid 'additionalProperties' in JSON Schema at '{hint}'"),
            };
        }

        // Compile `additionalProperties` value schema once (used for undeclared `required` keys and additional keys).
        let addl_val_expr: Option<String> = match addl {
            None | Some(Value::Bool(true)) => Some("json-value".to_string()),
            Some(Value::Bool(false)) => None,
            Some(schema_val @ Value::Object(_)) => {
                self.compile_value(schema_val, &format!("{hint}-addl-val"))?
            }
            Some(_) => bail!("invalid 'additionalProperties' in JSON Schema at '{hint}'"),
        };

        let empty_map = Map::new();
        let props = props_opt.unwrap_or(&empty_map);

        let mut all_known_keys = BTreeSet::new();
        for k in props.keys() {
            all_known_keys.insert(k.clone());
        }
        for r in &required_list {
            all_known_keys.insert(r.clone());
        }

        let mut prop_rules: Vec<(String, bool)> =
            Vec::with_capacity(props.len() + required_list.len());
        for (prop_name, prop_schema) in props {
            let is_req = required_set.contains(prop_name.as_str());
            match self.compile_value(prop_schema, &format!("{hint}-{prop_name}"))? {
                Some(val_expr) => {
                    let kv_expr = format!("{} \":\" ws {}", gbnf_string_token(prop_name), val_expr);
                    let kv_rule = self.add_rule(&format!("{hint}-kv-{prop_name}"), kv_expr)?;
                    prop_rules.push((kv_rule, is_req));
                }
                None => {
                    if is_req {
                        return Ok(None);
                    }
                }
            }
        }

        // Any required key absent from `properties` is governed by `additionalProperties`.
        for req_name in &required_list {
            if !props.contains_key(req_name) {
                let Some(ref aval) = addl_val_expr else {
                    // `additionalProperties: false` (or unsatisfiable) forbids this required key!
                    return Ok(None);
                };
                let kv_expr = format!("{} \":\" ws {}", gbnf_string_token(req_name), aval);
                let kv_rule = self.add_rule(&format!("{hint}-kv-{req_name}"), kv_expr)?;
                prop_rules.push((kv_rule, true));
            }
        }

        // Build `additionalProperties` key-value rule only when `additionalProperties` is explicitly enabled/schema-valued
        // or when `properties` is absent (`additionalProperties` defaults to `true` in JSON Schema!).
        // Wait: when `additionalProperties` is `None` (unspecified), JSON Schema allows extra keys, EXCEPT
        // extra keys must NEVER match any declared key in `all_known_keys` (including `\uXXXX` spellings)!
        let addl_kv_rule = if !matches!(addl, Some(Value::Bool(false)))
            && let Some(aval) = addl_val_expr.as_ref()
        {
            let key_rule =
                self.compile_string_excluding_keys(&all_known_keys, &format!("{hint}-addl-key"))?;
            let kv = format!("{key_rule} \":\" ws {aval}");
            Some(self.add_rule(&format!("{hint}-addl"), kv)?)
        } else {
            None
        };

        let obj_expr =
            self.build_ordered_object_fields(&prop_rules, addl_kv_rule.as_deref(), hint)?;
        Ok(Some(self.add_rule(hint, obj_expr)?))
    }

    /// Emits named shared suffix & start rules ($O(N)$ grammar size in the number of optional fields)
    /// for ordered object properties `(kv_rule, is_required)`.
    fn build_ordered_object_fields(
        &mut self,
        props: &[(String, bool)],
        addl_kv: Option<&str>,
        hint: &str,
    ) -> Result<String> {
        if props.is_empty() {
            return Ok(match addl_kv {
                Some(akv) => format!("\"{{\" ws ({akv} (\",\" ws {akv})*)? \"}}\" ws"),
                None => "\"{\" ws \"}\" ws".to_string(),
            });
        }

        let n = props.len();
        let mut suf_after: Vec<Option<String>> = vec![None; n];
        let mut cur_tail = match addl_kv {
            Some(akv) => {
                Some(self.add_rule(&format!("{hint}-addl-tail"), format!("(\",\" ws {akv})*"))?)
            }
            None => None,
        };
        suf_after[n - 1] = cur_tail.clone();

        for idx in (1..n).rev() {
            let (ref rule_i, is_req_i) = props[idx];
            let step_expr = match (is_req_i, &cur_tail) {
                (true, None) => format!("\",\" ws {rule_i}"),
                (true, Some(t)) => format!("\",\" ws {rule_i} {t}"),
                (false, None) => format!("(\",\" ws {rule_i})?"),
                (false, Some(t)) => format!("(\",\" ws {rule_i})? {t}"),
            };
            let suf_rule = self.add_rule(&format!("{hint}-suf-{idx}"), step_expr)?;
            cur_tail = Some(suf_rule);
            suf_after[idx - 1] = cur_tail.clone();
        }

        let first_req = props.iter().position(|(_, req)| *req);
        let limit = first_req.unwrap_or(n - 1);

        let emit_at = |idx: usize, suf: &[Option<String>]| -> String {
            let rule_i = &props[idx].0;
            match &suf[idx] {
                Some(t) => format!("{rule_i} {t}"),
                None => rule_i.clone(),
            }
        };

        let mut nonempty = if first_req.is_some() {
            emit_at(limit, &suf_after)
        } else {
            let last_emit = emit_at(limit, &suf_after);
            match addl_kv {
                Some(akv) => self.add_rule(
                    &format!("{hint}-start-{limit}"),
                    format!("{last_emit} | {akv} (\",\" ws {akv})*"),
                )?,
                None => last_emit,
            }
        };

        for idx in (0..limit).rev() {
            let here = emit_at(idx, &suf_after);
            nonempty = self.add_rule(
                &format!("{hint}-start-{idx}"),
                format!("{here} | {nonempty}"),
            )?;
        }

        Ok(if first_req.is_some() {
            format!("\"{{\" ws {nonempty} \"}}\" ws")
        } else {
            format!("\"{{\" ws ({nonempty})? \"}}\" ws")
        })
    }

    /// Compiles a GBNF rule matching any valid JSON string token (`"..." ws`) whose decoded
    /// Unicode character sequence is NOT in `excluded_keys` (accounting for raw UTF-8, short
    /// backslash escapes, `\uXXXX` BMP escapes, and `\uHHHH\uLLLL` UTF-16 surrogate pairs).
    fn compile_string_excluding_keys(
        &mut self,
        excluded_keys: &BTreeSet<String>,
        hint: &str,
    ) -> Result<String> {
        if excluded_keys.is_empty() {
            return Ok("json-string".to_string());
        }

        #[derive(Default)]
        struct KeyTrie {
            terminal: bool,
            children: BTreeMap<char, usize>,
        }

        let mut nodes = vec![KeyTrie::default()];
        for key in excluded_keys {
            let mut cur = 0usize;
            for ch in key.chars() {
                let next_idx = if let Some(&existing) = nodes[cur].children.get(&ch) {
                    existing
                } else {
                    if nodes.len() >= MAX_GRAMMAR_RULES {
                        bail!(
                            "JSON Schema at '{hint}' exceeds maximum GBNF rule budget ({MAX_GRAMMAR_RULES})"
                        );
                    }
                    let id = nodes.len();
                    nodes.push(KeyTrie::default());
                    nodes[cur].children.insert(ch, id);
                    id
                };
                cur = next_idx;
            }
            nodes[cur].terminal = true;
        }

        let mut state_rules = vec![String::new(); nodes.len()];
        for idx in (0..nodes.len()).rev() {
            let mut alts = Vec::new();
            if !nodes[idx].terminal {
                alts.push("\"\\\"\" ws".to_string());
            }
            if nodes[idx].children.is_empty() {
                // `terminal` must be true here (leaf of non-empty trie, or empty-string key).
                alts.push("json-char+ \"\\\"\" ws".to_string());
            } else {
                let branch_chars: BTreeSet<char> = nodes[idx].children.keys().copied().collect();
                let not_branch_char = self.add_rule(
                    &format!("{hint}-not-{idx}"),
                    gbnf_json_char_excluding(&branch_chars),
                )?;
                alts.push(format!("{not_branch_char} json-char* \"\\\"\" ws"));
                let children_vec: Vec<(char, usize)> =
                    nodes[idx].children.iter().map(|(&c, &n)| (c, n)).collect();
                for (ch, child_idx) in children_vec {
                    let match_ch =
                        self.add_rule(&format!("{hint}-ch-{idx}"), gbnf_json_char_matching(ch))?;
                    let child_rule = &state_rules[child_idx];
                    alts.push(format!("{match_ch} {child_rule}"));
                }
            }
            state_rules[idx] = self.add_rule(&format!("{hint}-st-{idx}"), alts.join(" | "))?;
        }

        let root_state = &state_rules[0];
        self.add_rule(hint, format!("\"\\\"\" {root_state}"))
    }
}
