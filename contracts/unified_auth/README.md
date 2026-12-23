# UnifiedAuth contract

## Principal model

`UnifiedAuth` has three principal categories:

| Principal | Authority | Trust assumption |
| --- | --- | --- |
| `SuperAdmin` | One-time stored bootstrap address; grant/revoke roles; register/unregister contracts; transfer the SuperAdmin | The deployment/bootstrap transaction must select a controlled address. There is no recovery if that key is lost. |
| Role principal | An account or contract address in `HasRole(Address, UnifiedRole)` | The address must authenticate in mutating entry points. A role assignment grants only the operations documented for that role. |
| Registered contract | An address plus `ContractId` stored by the SuperAdmin | Registration is metadata. It does not grant a role and must not be treated as caller authentication. |

The emergency entry points use `env.invoker()` as the principal, call
`require_auth()`, and then require `EmergencyAdmin`. A contract address that
invokes `UnifiedAuth` is authenticated separately and must hold the role for
that contract address. `env.current_contract_address()` is not a proxy for the
human or contract that initiated the call.

## Supported behavior

- Initialization succeeds once and stores the SuperAdmin.
- `grant_role` and `revoke_role` require the stored SuperAdmin.
- `transfer_super_admin` requires the current SuperAdmin and transfers
  authority in one storage transition.
- `has_role` and `require_role` read the persistent role map; missing roles
  mean denied.
- An authenticated `EmergencyAdmin` can trigger or end emergency state. The
  state records the authenticated invoker, ledger timestamp, and reason.
- SuperAdmin can register or unregister known `ContractId` values and retrieve
  their addresses.
- Query entry points are read-only and do not expose values except stored
  addresses, roles, and emergency state.

## Failure and denial behavior

All privileged state transitions fail closed. Failures use the shared
`contract_failure::FailureReason` codes:

| Condition | Failure |
| --- | --- |
| Contract state was already initialized | `AlreadyInitialized` |
| Privileged operation is called before initialization | `NotInitialized` |
| Current principal is not authenticated or lacks the required role | `Unauthorized` |
| Emergency mode is triggered while already active | `EmergencyMode` |
| Emergency mode is ended while already inactive | `NotInEmergencyMode` |

Authentication checks happen before role checks and storage mutation.
Authorization denials emit no role-grant or emergency-state event. Query
methods return defaults (`false` or `None`) for absent state; they do not
infer authorization.

## Compatibility

- Keep `UnifiedRole` and `ContractId` variants aligned across every contract
  that imports or mirrors these types.
- Keep `HasRole(Address, UnifiedRole)` as the persistent role source of truth.
- Do not add role inference or implicit SuperAdmin role: the separate
  `SuperAdmin` address remains the administrative principal.
- Preserve event topic and payload fields for deployments that index audit
  events. Additive variants or fields require a migration and new contract
  deployment rather than in-place reinterpretation.
- Read-only compatibility is preserved: absent role and absent registration
  remain `false`, and absent emergency state remains inactive.
