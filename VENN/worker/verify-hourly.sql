SELECT
  COUNT(*) AS hourly_rows,
  COALESCE(SUM(requests), 0) AS compare_requests,
  COALESCE(SUM(CASE WHEN event_name = 'compare_success' THEN requests ELSE 0 END), 0) AS successes,
  COALESCE(SUM(calls_35), 0) AS attempts_35,
  COALESCE(SUM(calls_31), 0) AS attempts_31,
  COALESCE(SUM(repair_calls), 0) AS translation_attempts,
  MAX(hour_utc) AS latest_hour_utc
FROM compare_hourly
WHERE worker_version = '0.3.18';
