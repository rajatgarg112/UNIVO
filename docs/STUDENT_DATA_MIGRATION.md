# Coordinated Student cutover
Legacy writers remain authoritative until their workflow is switched. Shared mutations are explicitly gated by `uv_shared_cutover` (JSON object with boolean workflow keys: attendance, assignments, notes, rooms, gatePasses, complaints, announcements). Notifications are active immediately. No legacy key is deleted or overwritten.

Do NOT enable a workflow while its legacy Student writer is active. Tanvi must replace its readers AND writers, reconcile/import records in a reviewed migration, then Arnav can set that workflow flag true. Until then shared queries describe staging data, not the live legacy workflow. This deliberate gate prevents silent dual writable sources. No automatic promotion/import of ambiguous legacy records is performed.

| Pages | Legacy source | Cutover |
|---|---|---|
| Profile, Dashboard | uv_students_data | Reconcile edited student records into shared students; switch profile mutations before rooms cutover |
| Attendance, Dashboard, Profile | uv_attendance_data_v2 | Keep aggregate history separately; use daily shared attendance only prospectively |
| Assignments, Dashboard | uv_assignments_local_v1 | Separate assignment definitions from individual submissions/grades; map faculty, class and subject before importing |
| NotesHub, Topbar search | uv_notes_hub_v2 | Map author ownership and class; replace local CRUD/search source |
| HostelOverview, room details, Profile | students/hostelRooms JSON and local profile | Reconcile unmatched room labels and occupiedBeds before enabling rooms |
| GatePass | univo_hostel_gate_passes | Resolve owner, hostel, dates/status; replace local writes with shared API |
| HostelRequests | univo_hostel_complaints | Resolve owner and room; map Pending/In Progress/Resolved to open/in_progress/resolved |
| Notifications | uv_notifications | Imported once into shared notifications; unscoped old records assigned to STU001, never broadcast; old key retained as archive |

Shared source is one versioned envelope `uv_shared_v2`: {version:2,data:{students,rooms,blocks,attendance,assignments,submissions,notes,gatePasses,complaints,announcements,notifications}}. New workflow collections start empty. Existing JSON students/rooms/blocks reused; legacy records remain untouched, not silently normalized. Invalid/version-mismatched shared storage fails closed and requires manual recovery. Back up the envelope and legacy keys before migration; never clear LocalStorage.

Rajat and Pranav may develop against disposable test storage with cutover flags enabled. Integrated workflows in the real demo remain blocked until Tanvi's coordinated cutover. No business UI changed in Phase 2.
