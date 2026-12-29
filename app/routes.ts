import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  layout("routes/protected-layout.tsx", [
    index("routes/today.tsx"),
    route("projects", "routes/projects.tsx"),
    route("projects/:streamId", "routes/stream-detail.tsx"),
    route("ideas", "routes/ideas.tsx"),
    route("calendar", "routes/calendar.tsx"),
  ]),
] satisfies RouteConfig;
