import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectionDialog } from "./ConnectionDialog";
import { useStore } from "../state/store";

beforeEach(() => useStore.getState().reset());

describe("ConnectionDialog", () => {
  it("renders fields and saves on submit", async () => {
    useStore.getState().openConnectionDialog();
    render(<ConnectionDialog />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/host/i), "127.0.0.1");
    // port: default is 5432, leave as-is
    await user.type(screen.getByLabelText(/user/i), "postgres");
    await user.type(screen.getByLabelText(/password/i), "x");
    await user.click(screen.getByRole("button", { name: /connect/i }));
    expect(useStore.getState().connection?.host).toBe("127.0.0.1");
    expect(useStore.getState().connection?.port).toBe(5432);
    expect(useStore.getState().connectionDialogOpen).toBe(false);
  });

  it("does not render saved-profiles block in MVP", () => {
    useStore.getState().openConnectionDialog();
    render(<ConnectionDialog />);
    expect(screen.queryByText(/saved profiles/i)).not.toBeInTheDocument();
  });
});
