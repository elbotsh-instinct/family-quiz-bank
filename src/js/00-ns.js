// THE ONE NAMESPACE. New and moved top level names live here instead of the global scope.
// Why: every js file is concatenated into one script, so a name declared twice silently replaces the
// first one and a call site written for the old shape then reaches the new function with the wrong
// arguments and does nothing. flyPts did exactly that for weeks. t511 fails the build on a duplicate
// top level name; this object is where names go when they are moved out of the global scope.
// Batch order: smallest safe file first (no name referenced from an inline onclick/onchange), then by
// file size. 21-room-scene.js was batch 1: one name, two call sites, no html handler.
const FQ = (window.FQ = window.FQ || {});
