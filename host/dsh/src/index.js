import { React, bind } from "./host.js";
import { parseDetail } from "./protocol.js";
import { bindSidebar, openResource } from "./sidebar.js";
import { ConfirmCard } from "./ConfirmCard.jsx";
import { PreviewCard } from "./PreviewCard.jsx";

export { bind, openResource };

// sidebarRight is what opens a preview or the delivered deck in the DSH
// document viewer; the card itself only needs the slots service to appear.
export const inject = ["slots", "sidebarRight"];

export function apply(ctx) {
  bindSidebar(ctx.sidebarRight);
  ctx.slots.inject("conversation.composer", () => ctx.slots.register(
    {
      name: "conversation.composer",
      // After the stock composer and db-ppt's gallery, both of which decline
      // our question ids; the first non-null selection wins.
      priority: -90,
      select: ({ pendingInteraction }) => (parseDetail(pendingInteraction) ? pendingInteraction : null),
    },
    (props) => {
      const pending = props.matched;
      const question = pending.questions[0];
      const detail = JSON.parse(question.detail);
      const card = detail.view === "preview" ? PreviewCard : ConfirmCard;
      return React.createElement(card, { key: question.id, detail, pending, question });
    },
  ));
}
