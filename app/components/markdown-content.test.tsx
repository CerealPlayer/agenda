import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownContent } from "./markdown-content";

describe("MarkdownContent safety", () => {
  it("renders standard Markdown elements cleanly", () => {
    render(
      <MarkdownContent content={"## Wrap-up\n\nShipped **v1** with:\n- tests\n- [docs](https://example.com)"} />,
    );
    expect(screen.getByRole("heading", { name: "Wrap-up" })).toBeInTheDocument();
    expect(screen.getByText("v1").tagName).toBe("STRONG");
    expect(screen.getByText("tests").tagName).toBe("LI");
    const link = screen.getByRole("link", { name: "docs" });
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("neutralizes raw HTML tags and inline event handlers", () => {
    const { container } = render(
      <MarkdownContent
        content={
          'Hello <script>alert("xss")</script> and <img src="x" onerror="alert(1)" /> world'
        }
      />,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("Hello");
    expect(container.textContent).toContain("world");
  });
});
