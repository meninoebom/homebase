const NEW_ISSUE_URL = "https://github.com/meninoebom/homebase/issues/new/choose";

export function FeedbackLink() {
  return (
    <a href={NEW_ISSUE_URL} target="_blank" rel="noreferrer">
      Feedback
    </a>
  );
}
