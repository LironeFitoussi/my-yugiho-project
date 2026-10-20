// Client navigations only re-render below the shared segment, so the (dashboard) loading boundary
// doesn't cover moves into or between detail pages; this one does (instant navigation).
export { default } from "../../loading";
