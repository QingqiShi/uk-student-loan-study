import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { OverseasRepaymentEstimator } from "./OverseasRepaymentEstimator";

/**
 * Does to the DOM what Chrome's page translation does: replaces each text node
 * with nested elements that hold a new text node. The wording stays the
 * same, so the result can be compared with the untranslated page.
 */
function translatePage(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    if (walker.currentNode instanceof Text) textNodes.push(walker.currentNode);
  }
  for (const node of textNodes) {
    if (node.data.trim() === "" || node.parentElement?.closest("option")) {
      continue;
    }
    const outer = document.createElement("span");
    const inner = document.createElement("span");
    inner.append(node.data);
    outer.append(inner);
    node.replaceWith(outer);
  }
}

const choosePlan = (name: string) => (user: UserEvent) =>
  user.click(screen.getByRole("button", { name }));
const chooseDestination = (name: string) => (user: UserEvent) =>
  user.selectOptions(screen.getByLabelText("Destination"), name);
const enterSalary = (salary: string) => async (user: UserEvent) => {
  const input = screen.getByLabelText("Annual salary");
  await user.clear(input);
  await user.type(input, salary);
};
const chooseCurrency = (index: number) => (user: UserEvent) => {
  const group = screen.getByRole("group", { name: "Currency" });
  return user.click(within(group).getAllByRole("button")[index]);
};

type Step = (user: UserEvent) => Promise<void>;

async function textAfter(steps: Step[], translated: boolean) {
  const user = userEvent.setup();
  const { container } = render(<OverseasRepaymentEstimator />);
  for (const step of steps) {
    if (translated) translatePage(container);
    await step(user);
  }
  const text = container.textContent;
  cleanup();
  return text;
}

describe("OverseasRepaymentEstimator on a translated page", () => {
  it.each<[string, Step[]]>([
    ["Plan 1", [choosePlan("Plan 1")]],
    ["Plan 4 and back", [choosePlan("Plan 4"), choosePlan("Plan 2")]],
    ["Plan 5", [choosePlan("Plan 5")]],
    ["Postgraduate", [choosePlan("Postgraduate")]],
    ["another destination", [chooseDestination("Ireland")]],
    [
      "a sterling destination and back",
      [chooseDestination("Gibraltar"), chooseDestination("Australia")],
    ],
    ["a salary below the threshold", [enterSalary("5000")]],
    [
      "a salary below the threshold and back",
      [enterSalary("5000"), enterSalary("90000")],
    ],
    ["the local currency", [chooseCurrency(1)]],
    ["the local currency and back", [chooseCurrency(1), chooseCurrency(0)]],
  ])("shows the same figures after choosing %s", async (_name, steps) => {
    const expected = await textAfter(steps, false);

    expect(await textAfter(steps, true)).toBe(expected);
  });
});
