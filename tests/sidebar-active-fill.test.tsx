// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/registry/default/sidebar-menu";

// The active row's background is an overlay that needs a measured row, so
// server HTML has none: without a fill of its own, the row painted bare and
// its background popped in once the page hydrated.
describe("Sidebar active row in server HTML", () => {
  it("fills the active row and sub-row, and only those", () => {
    const html = renderToString(
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton>Idle</SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton isActive>Active</SidebarMenuButton>
          <SidebarMenuSub>
            <SidebarMenuSubItem>
              <SidebarMenuSubButton isActive>Active sub</SidebarMenuSubButton>
            </SidebarMenuSubItem>
            <SidebarMenuSubItem>
              <SidebarMenuSubButton>Idle sub</SidebarMenuSubButton>
            </SidebarMenuSubItem>
          </SidebarMenuSub>
        </SidebarMenuItem>
      </SidebarMenu>
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    const filled = [...doc.querySelectorAll("[data-sidebar]")].filter((el) => el.classList.contains("bg-active"));
    expect(filled.map((el) => el.getAttribute("data-active"))).toEqual(["true", "true"]);
  });
});
