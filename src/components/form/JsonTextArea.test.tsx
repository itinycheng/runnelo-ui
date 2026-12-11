import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import JsonTextArea from "./JsonTextArea";

describe("JsonTextArea", () => {
  it("parses valid JSON on blur and emits the object", () => {
    const onChange = vi.fn();
    render(<JsonTextArea value={{}} onChange={onChange} />);
    const ta = screen.getByRole("textbox");
    fireEvent.change(ta, { target: { value: '{"k":"v"}' } });
    fireEvent.blur(ta);
    expect(onChange).toHaveBeenLastCalledWith({ k: "v" });
  });

  it.each(["{bad}", "null", "[]", "42"])("shows an error and does not emit a non-object JSON value (%s)", (value) => {
    const onChange = vi.fn();
    render(<JsonTextArea value={{}} onChange={onChange} />);
    const ta = screen.getByRole("textbox");
    fireEvent.change(ta, { target: { value } });
    fireEvent.blur(ta);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(/JSON/i)).toBeInTheDocument();
  });
});
