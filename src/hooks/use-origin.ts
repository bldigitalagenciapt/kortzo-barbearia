import { useEffect, useState } from "react";

/**
 * Mantém o primeiro HTML do servidor idêntico ao primeiro render do navegador.
 * Depois da hidratação, completa links públicos com o domínio atual.
 */
export function useOrigin() {
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  return origin;
}
