import type { PlatformPlugin } from "@eops/plugin-sdk";
import { ContingencyCallDetailPage } from "./client/pages/ContingencyCallDetailPage";
import { ContingencyCallFormPage } from "./client/pages/ContingencyCallFormPage";
import { ContingencyCallListPage } from "./client/pages/ContingencyCallListPage";
import { ContingencyDashboardPage } from "./client/pages/ContingencyDashboardPage";
import { ContingencyReservesPage } from "./client/pages/ContingencyReservesPage";
import { ContingencySuppliesPage } from "./client/pages/ContingencySuppliesPage";
import { manifest } from "./manifest";

export const contingencySuppliesPlugin: PlatformPlugin = {
  manifest,
  View: ContingencyDashboardPage,
  routes: [
    { path: "/contingency-supplies", Component: ContingencyDashboardPage },
    { path: "/contingency-supplies/calls", Component: ContingencyCallListPage },
    { path: "/contingency-supplies/calls/new", Component: ContingencyCallFormPage },
    {
      path: "/contingency-supplies/calls/:id/edit",
      Component: ContingencyCallFormPage,
    },
    {
      path: "/contingency-supplies/calls/:id",
      Component: ContingencyCallDetailPage,
    },
    {
      path: "/contingency-supplies/supplies",
      Component: ContingencySuppliesPage,
    },
    {
      path: "/contingency-supplies/reserves",
      Component: ContingencyReservesPage,
    },
  ],
};
