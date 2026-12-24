WITH per_day AS (
  SELECT date(hour_utc, '+9 hours') AS date_kst,
    SUM(requests) AS total,
    SUM(CASE WHEN event_name = 'compare_success' THEN requests ELSE 0 END) AS successes,
    SUM(CASE WHEN event_name = 'request_rejected' THEN requests ELSE 0 END) AS rejected,
    SUM(CASE WHEN event_name = 'rate_limited' THEN requests ELSE 0 END) AS limited,
    SUM(CASE WHEN event_name = 'daily_quota' THEN requests ELSE 0 END) AS daily_quota_failures,
    SUM(CASE WHEN event_name = 'api_throttled' THEN requests ELSE 0 END) AS other_api_limits,
    SUM(CASE WHEN route = 'auto' THEN requests ELSE 0 END) AS automatic,
    SUM(CASE WHEN route = 'auto' AND event_name = 'compare_success' THEN requests ELSE 0 END) AS auto_successes,
    SUM(CASE WHEN event_name = 'compare_success' THEN duration_ms_sum ELSE 0 END) AS success_ms,
    SUM(CASE WHEN event_name = 'compare_success' THEN two_answers ELSE 0 END) AS pairs,
    SUM(CASE WHEN event_name = 'compare_success' THEN three_answers ELSE 0 END) AS triples,
    SUM(calls_35) AS attempts_35, SUM(calls_31) AS attempts_31, SUM(repair_calls) AS translation_attempts
  FROM compare_hourly
  GROUP BY date(hour_utc, '+9 hours')
)
SELECT date_kst, total, successes,
  ROUND(100.0 * successes / NULLIF(total - rejected - limited, 0), 2) AS success_pct,
  rejected, limited, daily_quota_failures, other_api_limits, automatic, auto_successes,
  ROUND(100.0 * auto_successes / NULLIF(automatic, 0), 2) AS auto_success_pct,
  attempts_35, attempts_31, translation_attempts, pairs, triples,
  ROUND(1.0 * success_ms / NULLIF(successes, 0), 1) AS avg_success_ms
FROM per_day ORDER BY date_kst DESC;
