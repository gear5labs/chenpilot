# Strategy execution boundary

## Threat model

The boundary separates the principals that may change strategy risk state:

| Principal | Authority | Trust assumption |
| --- | --- | --- |
| `Admin` / `StrategyAdmin` | Legacy bootstrap authority, or the UnifiedAuth `StrategyAdmin` role after migration | Must be an authenticated address controlled through operational governance. |
| `StrategyOperator` | Allocate strategy capital | May submit operations, but cannot register/disable strategies or change limits. |
| `VaultAdmin` | Compatibility allocation authority | A vault integration may hold this role only if it cannot act for arbitrary users. |
| `OracleProvider` | Publish strategy health | Health is advisory and can auto-disable critical/compromised strategies; it is not trusted to change allocation limits. |
| `EmergencyAdmin` | Force-withdraw allocated capital | Limited to active emergency state and is not a grant to bypass registration or role checks. |
| Strategy caller / withdrawal owner | Request and complete withdrawals for the authenticated invoker | Must authenticate; withdrawal identity is the invoker, not the contract address. |

Strategy addresses are untrusted. They are accepted only after strategy
registration authorizes the address and verifies the audit metadata. External
strategy calls are not implemented as direct trust transfers in this contract;
integrations must treat strategy return/failure behavior atomically.

## Supported behavior

- Before auth migration, the stored bootstrap `Admin` remains the privileged
  principal for compatibility.
- `complete_auth_migration` is a one-way switch. After it completes,
  privileged operations require the matching role in UnifiedAuth.
- `register_strategy`, `disable_strategy`, limit changes, health updates,
  allocation, withdrawals, and emergency withdrawal require authenticated
  principals.
- Allocation is positive-only and constrained by total, per-strategy,
  diversification, and concentration limits.
- Withdrawal requests are keyed to the authenticated invoker and become
  eligible at the strategy's withdrawal-delay timestamp.
- Critical or compromised health automatically disables the strategy.
- Emergency withdrawal is denied unless UnifiedAuth reports active emergency
  state and the caller has `EmergencyAdmin`.

## Failure assumptions

The contract fails closed for missing principal authentication, missing
roles, uninitialized state, missing strategies, invalid/expired audit state,
and allocation or withdrawal boundary violations. It uses shared
`contract_failure::FailureReason` values where available.

The following external failure assumptions are explicit:

- If UnifiedAuth is unavailable after migration, role or emergency checks
  fail the operation; no local fallback role is inferred.
- If strategy execution, withdrawal, or emergency withdrawal calls fail in an
  integration, the surrounding transaction must roll back storage changes.
- Audit-signature verification is an integration boundary, not an implicit
  trust grant. A deployment must not register strategies until a real
  auditor-key verifier is configured.
- Absence of a strategy or withdrawal is `NotFound`/invalid-state behavior,
  not success.

## Compatibility

- `Admin`, `UnifiedAuth`, and role enum variants must remain encoded
  consistently with existing deployments.
- `UnifiedRole` variants must stay in variant order with
  `unified_auth::UnifiedRole`.
- Existing deployments may remain in legacy-admin mode until
  `complete_auth_migration` is called. Reverting migration is unsupported.
- Query methods remain read-only and return stored/default values. Absence of
  emergency state is inactive; absence of health or metadata is `None`.
- Event topics and payload fields are audit compatibility surfaces. They must
  not be repurposed to carry caller identity or authorization status.
