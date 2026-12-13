import { useEffect, useMemo } from "react";
import { useAuth } from "./auth";
import { syncGrammar, useGrammarData } from "./grammar-store";

/** Tiến độ ngữ pháp của người đang dùng; mở màn thì hỏi lại server */
export function useGrammar() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const { done, best } = useGrammarData();
  useEffect(() => {
    void syncGrammar(uid);
  }, [uid]);
  const doneSet = useMemo(() => new Set(done), [done]);
  return { uid, done: doneSet, best };
}
