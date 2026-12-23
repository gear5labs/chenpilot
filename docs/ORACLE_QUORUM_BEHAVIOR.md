# Oracle Quorum Behavior for Conflicting Source Observations

## Overview
When configuring multiple oracle sources in Chen Pilot, consumers require deterministic outcomes when source observations disagree beyond a safe tolerance.

## Supported Behavior & Tolerances
- **Median / Average Aggregation**: When sources are within the configured tolerance band, observations are aggregated deterministically.
- **Tolerance Threshold**: Configured via `maxDeviationPercent` or absolute deviation bounds.
- **Quorum Threshold**: Requires at least `minQuorum` valid source observations to agree within tolerance.

## Failure Cases
- **QUORUM_NOT_MET**: Fewer valid responses than `minQuorum` are received.
- **EXCESSIVE_DEVIATION**: Source observations diverge beyond the permitted tolerance band, triggering automatic halt or fallback to a safe stale state.

## Compatibility Requirements
- All oracle source adapters must report timestamps and signed price/observation payloads.
