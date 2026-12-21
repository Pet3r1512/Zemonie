import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import StarRating from "./StarRating";

function ControlledRating() {
  const [rating, setRating] = useState(1);
  return <StarRating value={rating} onChange={setRating} label="Your rating" />;
}

describe("StarRating", () => {
  it("exposes an accessible read-only rating", () => {
    render(<StarRating value={4} readOnly />);

    expect(screen.getByRole("img", { name: "4 out of 5 stars" })).toBeInTheDocument();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });

  it("labels every input and selects a rating", async () => {
    const user = userEvent.setup();
    render(<ControlledRating />);

    expect(screen.getByRole("radiogroup", { name: "Your rating" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(screen.getByRole("radio", { name: "1 star" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "4 stars" }));

    expect(screen.getByRole("radio", { name: "4 stars" })).toBeChecked();
  });
});
