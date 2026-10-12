import { NotFoundState } from "@/components/not-found-state";

export default function ListingNotFound() {
  return (
    <NotFoundState
      title="This listing isn't available"
      body="The seller may have taken it down, or the link is wrong. Search for something similar instead."
    />
  );
}
