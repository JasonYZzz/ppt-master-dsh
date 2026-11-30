// React arrives through the DSH module table when the loader calls the
// factory. Nothing imports React at module scope, so the built file can be
// evaluated before the factory has a `require`.
export const React = {};

export function bind(load) {
  Object.assign(React, load("react"));
}
