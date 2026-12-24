CREATE TABLE IF NOT EXISTS compare_hourly (
  hour_utc TEXT NOT NULL CHECK (
    length(hour_utc) = 20 AND
    strftime('%Y-%m-%dT%H:00:00Z', hour_utc) IS hour_utc
  ),
  event_name TEXT NOT NULL CHECK (event_name IN (
    'compare_success', 'request_rejected', 'rate_limited', 'daily_quota',
    'api_throttled', 'api_unavailable', 'compare_timeout', 'invalid_result',
    'config_error', 'internal_error'
  )),
  route TEXT NOT NULL CHECK (route IN ('primary', 'auto', 'manual', 'none')),
  language TEXT NOT NULL CHECK (language IN (
    'ko', 'en', 'ja', 'zh-CN', 'es', 'pt-BR', 'fr', 'de', 'na'
  )),
  worker_version TEXT NOT NULL CHECK (
    length(worker_version) BETWEEN 5 AND 24 AND
    worker_version NOT GLOB '*[^0-9.]*' AND
    worker_version GLOB '[0-9]*.[0-9]*.[0-9]*'
  ),
  requests INTEGER NOT NULL DEFAULT 1 CHECK (typeof(requests) = 'integer' AND requests >= 0),
  duration_ms_sum INTEGER NOT NULL DEFAULT 0 CHECK (typeof(duration_ms_sum) = 'integer' AND duration_ms_sum >= 0),
  calls_35 INTEGER NOT NULL DEFAULT 0 CHECK (typeof(calls_35) = 'integer' AND calls_35 >= 0),
  calls_31 INTEGER NOT NULL DEFAULT 0 CHECK (typeof(calls_31) = 'integer' AND calls_31 >= 0),
  repair_calls INTEGER NOT NULL DEFAULT 0 CHECK (typeof(repair_calls) = 'integer' AND repair_calls >= 0),
  two_answers INTEGER NOT NULL DEFAULT 0 CHECK (typeof(two_answers) = 'integer' AND two_answers >= 0),
  three_answers INTEGER NOT NULL DEFAULT 0 CHECK (typeof(three_answers) = 'integer' AND three_answers >= 0),
  CHECK (repair_calls <= calls_35 + calls_31),
  CHECK (two_answers + three_answers <= requests),
  PRIMARY KEY (hour_utc, event_name, route, language, worker_version)
);
