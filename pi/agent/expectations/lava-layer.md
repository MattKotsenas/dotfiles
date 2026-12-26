# Avoid Lava Layer

[Mike Hadlow's “The Lava Layer Anti-Pattern”](https://mikehadlow.blogspot.com/2014/12/the-lava-layer-anti-pattern.html)
describes how successive improvements can leave several ways of doing the same thing scattered through a
codebase. Consistent older code can be easier to maintain than a partly adopted replacement.

Before refactoring, [establish why the old mechanism exists](chestertons-fence.md). Identify what
the new one replaces and verify the behavior that must stay the same. Apply the
[cleanup rule](necessary-and-sufficient.md) to the entire retired path, including configuration.

If both implementations must remain, explain why. If one is temporary, say when it can be removed.
If the addition replaces nothing, explain what it enables that the existing code cannot do.
