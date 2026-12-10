import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { SnackbarProvider } from "#components/Snackbar";
import { IpcChannels } from "#shared/channels";
import { failure, mockApi, ok } from "#test/api-mock";
import { createTestQueryClient } from "#test/utils";

import type { BookPreview } from "../types";

import { LockedBooks } from "./LockedBooks";

const renderLocked = (previews: BookPreview[] | "error") => {
  const invoke = mockApi({
    [IpcChannels.library.books.preview]: () =>
      previews === "error" ? failure("INTERNAL", "falhou") : ok(previews),
    [IpcChannels.account.checkout]: () => ok(undefined),
  });

  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={["/library/books"]}>
          <Routes>
            <Route path="/library/books" element={<LockedBooks />} />
            <Route path="/library" element={<p>biblioteca</p>} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

  return invoke;
};

const previews: BookPreview[] = [
  { coverColor: "teal", kind: "pos" },
  { coverColor: "rose", kind: "course" },
  { coverColor: "amber", kind: "book" },
];

describe("LockedBooks", () => {
  it("when the user has books, should say how many were found and that the Pro brings them back", async () => {
    renderLocked(previews);

    expect(await screen.findByText("Os seus livros estão guardados")).toBeInTheDocument();
    expect(screen.getByText("Plano Pro")).toBeInTheDocument();
    expect(screen.getByText(/encontramos 3 livros salvos neste computador/i)).toBeInTheDocument();
    expect(screen.getByText(/você não perde nada/i)).toBeInTheDocument();
  });

  it("when the user has exactly one book, should draw exactly one fake book and use the singular", async () => {
    renderLocked(previews.slice(0, 1));

    expect(await screen.findByText(/encontramos 1 livro salvo neste computador/i)).toBeInTheDocument();
    expect(screen.getByTestId("locked-shelf").children).toHaveLength(1);
  });

  it("when the user has no books, should only explain that Books is a Pro feature", async () => {
    renderLocked([]);

    expect(await screen.findByText("Livros fazem parte do plano Pro")).toBeInTheDocument();
    expect(screen.queryByText(/encontramos/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("locked-shelf").children).toHaveLength(0);
  });

  it("when drawing the shelf, should show one fake book per real book, in the same colors and with no real text", async () => {
    renderLocked(previews);

    const shelf = await screen.findByTestId("locked-shelf");

    expect(shelf.children).toHaveLength(3);
    expect(shelf.textContent).toBe("");
    expect(shelf.innerHTML).toContain("from-teal-600");
    expect(shelf.innerHTML).toContain("from-rose-600");
    expect(shelf.innerHTML).toContain("from-amber-500");
    expect(screen.getByTestId("pro-wall-backdrop")).toHaveClass("blur-md");
  });

  it("when the preview is still loading, should not draw a shelf that is not the user's", () => {
    renderLocked(previews);

    expect(screen.queryByTestId("locked-shelf")).not.toBeInTheDocument();
  });

  it("when the preview cannot be read, should draw a sample shelf instead of nothing", async () => {
    renderLocked("error");

    expect(await screen.findByTestId("locked-shelf")).toBeInTheDocument();
    expect(screen.getByTestId("locked-shelf").children.length).toBeGreaterThan(0);
  });

  it("when the user clicks to subscribe, should open the checkout", async () => {
    const invoke = renderLocked(previews);

    await userEvent.click(await screen.findByRole("button", { name: "Assinar o Pro" }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.checkout));
  });

  it("when the user goes to the library, should leave the books", async () => {
    renderLocked(previews);

    await userEvent.click(await screen.findByRole("button", { name: "Ir para páginas" }));

    expect(await screen.findByText("biblioteca")).toBeInTheDocument();
  });
});
