import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Pager } from "./Pager";

describe("Pager", () => {
  it("ничего не рисует, если страница одна", () => {
    const { container } = render(
      <Pager page={1} pageSize={9} total={5} onChange={() => undefined} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("показывает страницы и сообщает о переходе", async () => {
    const onChange = vi.fn();
    render(<Pager page={2} pageSize={9} total={45} onChange={onChange} />);

    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(screen.getByRole("button", { name: "3" }));
    expect(onChange).toHaveBeenCalledWith(3);

    await userEvent.click(screen.getByRole("button", { name: "Предыдущая страница" }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it("прячет стрелки на краях и сжимает длинный ряд", () => {
    render(<Pager page={1} pageSize={9} total={108} onChange={() => undefined} />);

    expect(screen.getByRole("button", { name: "Предыдущая страница" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "12" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "5" })).not.toBeInTheDocument();
    expect(screen.getAllByText("…")).toHaveLength(1);
  });
});
