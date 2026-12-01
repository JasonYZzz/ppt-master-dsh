// React arrives through the DSH module table: the loader calls the factory
// with a `require` that resolves it. A namespace import keeps property access
// (React.createElement, React.Fragment) without a default-interop wrapper,
// exactly like the shipped client bundles.
import * as React from "react";

export { React };
