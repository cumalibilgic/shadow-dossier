# Simulation rules

These rules are what the engine does, and the tests in `tests/` hold it to them.

## Events

1. The same case with the same decisions always gives the same result.
2. An event happens when three things hold: every event in `requires` has happened, its own `when` holds, and its connection is open. Nothing else counts as a cause.
3. Settings are read at the moment an event happens. Switching a feature off before a result is shown therefore prevents it from being shown.
4. What an event carried or recorded is fixed at that moment. Changing a setting later does not rewrite it.

## Decisions

5. A decision has a moment and one or more settings. Everything up to and including that moment stays as it was.
6. The decided value holds from then on. Later events in the original story that set the same setting are superseded.
7. A decision is compared with the original *from its own moment*, not with how the story ends. Switching location off from the start of case 001 is a real alternative, although the original switches it off a minute later.
8. Choosing the value the original holds from that moment to the end removes the decision. “As it happened” always does.
9. The original timeline is never changed.

## Data

10. *Transient* data exists only while it is handled. *Persistent* data stays.
11. Protection on the way and readability on arrival are separate. An encrypted transfer can still be readable to its receiver.
12. What a node *could* read under the current settings is shown apart from what it *did* receive.

## Explanations

13. Every difference between two timelines is explained by following failed conditions and missing events back to a decision. Closeness in time is never used.
14. If the model defines no cause, the interface says so.

## Evidence

15. An explanation is *supported* or *contradicted* only when one complete, predefined combination of cards is connected to it. If both apply, contradiction wins.
16. Some explanations have no such combination. They stay open on purpose: “possible” is not “proven”.

## What is not modelled

Probability, attackers, software faults and time beyond the listed events. There are no privacy scores, because the model offers no basis for one.
