import { BaseMessage } from "@langchain/core/messages";
import { Annotation, messagesStateReducer } from "@langchain/langgraph";

export type UserRole = "guest" | "customer" | "admin";

export const AgentState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),
  userRole: Annotation<UserRole>({
    reducer: (_, next) => next ?? "guest",
    default: () => "guest",
  }),
  userId: Annotation<string | null>({
    reducer: (_, next) => next ?? null,
    default: () => null,
  }),
  isTransactionVerified: Annotation<boolean>({
    reducer: (_, next) => next ?? false,
    default: () => false,
  }),
});

export type AgentGraphState = typeof AgentState.State;
