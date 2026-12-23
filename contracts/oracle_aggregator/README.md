# Oracle Aggregator

Quorum-based aggregation across independent price sources for a single guarded asset.

## Freshness Windows per Price-Consuming Protocol

Different consuming protocols have varying risk sensitivities to stale pricing data:
- **Supported Behavior:** Protocols can request prices using protocol-scoped validation against `protocol_max_staleness_seconds` configured in `AggregateConfig`. When set, this overrides or enforces a stricter staleness ceiling than the global `max_staleness_seconds`.
- **Failure Cases:** If the time elapsed since the last successful aggregation exceeds the protocol-specific freshness window, calls requesting the price via the protocol-scoped entrypoint or verification fail safely with `OracleDataStale` or equivalent boundary enforcement.
- **Compatibility Requirements:** Backwards-compatible with existing global configurations where `protocol_max_staleness_seconds` is `None` (falling back to `max_staleness_seconds`). Upgrades to configurations are admin-gated via governance authorization.
