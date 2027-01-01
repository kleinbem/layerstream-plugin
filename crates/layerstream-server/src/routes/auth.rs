//! Constant-time Bearer API-key and internal worker-token authentication middleware and error envelopes.

use std::sync::Arc;

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::{Json, Router};
use serde::Serialize;

use super::build_router;
use super::state::AppState;

pub const WORKER_TOKEN_HEADER: &str = "x-layerstream-worker-token";

fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

#[derive(Debug, Serialize)]
struct ErrorEnvelope {
    error: ErrorBody,
}

#[derive(Debug, Serialize)]
struct ErrorBody {
    message: String,
    #[serde(rename = "type")]
    kind: String,
}

pub fn api_error(status: StatusCode, msg: impl Into<String>) -> Response {
    let kind = if status == StatusCode::UNAUTHORIZED {
        "authentication_error"
    } else if status == StatusCode::BAD_REQUEST
        || status == StatusCode::NOT_FOUND
        || status == StatusCode::FORBIDDEN
        || status == StatusCode::PAYLOAD_TOO_LARGE
    {
        "invalid_request_error"
    } else if status == StatusCode::SERVICE_UNAVAILABLE {
        "service_unavailable"
    } else {
        "server_error"
    };
    (
        status,
        Json(ErrorEnvelope {
            error: ErrorBody {
                message: msg.into(),
                kind: kind.to_string(),
            },
        }),
    )
        .into_response()
}

/// Wraps an Axum router with optional `Authorization: Bearer <api_key>` enforcement on all routes
/// except `/health`. An explicitly provided empty/whitespace `Some("")` fails closed (`401`).
pub fn with_api_key_auth(router: Router, api_key: Option<String>) -> Router {
    let Some(raw_key) = api_key else {
        return router;
    };
    let trimmed = raw_key.trim();
    if trimmed.is_empty() {
        return router.layer(axum::middleware::from_fn(
            move |req: axum::extract::Request, next: axum::middleware::Next| async move {
                if req.uri().path() == "/health" {
                    return next.run(req).await;
                }
                api_error(
                    StatusCode::UNAUTHORIZED,
                    "Unauthorized (empty API key configured)",
                )
            },
        ));
    }
    let expected = Arc::new(format!("Bearer {trimmed}").into_bytes());
    router.layer(axum::middleware::from_fn(
        move |req: axum::extract::Request, next: axum::middleware::Next| {
            let expected = expected.clone();
            async move {
                if req.uri().path() == "/health" {
                    return next.run(req).await;
                }
                let authorized = req
                    .headers()
                    .get(axum::http::header::AUTHORIZATION)
                    .map(|v| ct_eq(v.as_bytes(), &expected))
                    .unwrap_or(false);
                if !authorized {
                    return api_error(StatusCode::UNAUTHORIZED, "Unauthorized");
                }
                next.run(req).await
            }
        },
    ))
}

/// Builds the standalone HTTP router enforcing an optional `Authorization: Bearer <api_key>`
/// on `/v1/*` routes while keeping `/health` unauthenticated for liveness probes.
/// An explicitly provided empty/whitespace `Some("")` fails closed (`401`) rather than disabling auth.
pub fn build_router_with_api_key(state: AppState, api_key: Option<String>) -> Router {
    with_api_key_auth(build_router(state), api_key)
}

/// Builds the worker router requiring a matching `x-layerstream-worker-token` header on every request.
pub fn build_router_with_token(state: AppState, expected_token: String) -> Router {
    let expected = Arc::new(expected_token.into_bytes());
    let telemetry_state = state.clone();
    build_router(state)
        .route(
            "/_telemetry",
            axum::routing::get(move || {
                let snap = telemetry_state.telemetry_snapshot();
                async move { Json(snap) }
            }),
        )
        .layer(axum::middleware::from_fn(
            move |req: axum::extract::Request, next: axum::middleware::Next| {
                let expected = expected.clone();
                async move {
                    let authorized = req
                        .headers()
                        .get(WORKER_TOKEN_HEADER)
                        .map(|v| ct_eq(v.as_bytes(), &expected))
                        .unwrap_or(false);
                    if !authorized {
                        return api_error(StatusCode::FORBIDDEN, "missing or invalid worker token");
                    }
                    next.run(req).await
                }
            },
        ))
}
