# Keep boundaries and ownership sound

Choose boundaries that let each side be understood and changed independently. Point dependencies one way,
toward the stable and the owned, never in a cycle. Give each piece of state one owner, or a defined consistency
rule where it genuinely has several.

If callers must remember which values or transitions are valid, consider
[encoding the invariant](illegal-states.md).

Try a likely maintenance edit to one decision. Would it silently break another? Trace a concrete example.
Unmanaged writers to one truth invite races. Parts that must change in lockstep may belong together under
one owner rather than behind a boundary.
