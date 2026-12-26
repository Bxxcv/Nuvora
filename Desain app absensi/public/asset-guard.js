// Reduce accidental extraction through browser actions. Rendered client assets cannot be made DRM-proof.
(() => {
  const editable = (target) =>
    target instanceof Element &&
    !!target.closest('input,textarea,[contenteditable="true"]');
  ["contextmenu", "copy", "cut", "dragstart", "selectstart"].forEach((type) =>
    document.addEventListener(
      type,
      (event) => {
        if (!editable(event.target)) event.preventDefault();
      },
      true,
    ),
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const k = event.key.toLowerCase();
      if (
        k === "s" ||
        k === "p" ||
        (!editable(event.target) && ["c", "x", "a"].includes(k))
      )
        event.preventDefault();
    },
    true,
  );
  document.addEventListener(
    "click",
    (event) => {
      const link =
        event.target instanceof Element && event.target.closest("a[download]");
      if (link) event.preventDefault();
    },
    true,
  );
})();
