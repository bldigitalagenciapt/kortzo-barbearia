import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, resolveCurrency, type CompanyCurrency } from "@/lib/currency";
import { companyRegion, validCompanyDocument } from "@/lib/company-region";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function CompanyCurrencySettings() {
  const { data: company } = useCurrentCompany();
  const { user, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const savedCurrency = resolveCurrency(company?.currency);
  const [currency, setCurrency] = useState<CompanyCurrency>(savedCurrency);
  const region = companyRegion(currency);
  const [document, setDocument] = useState("");
  useEffect(() => { setDocument(currency === "EUR" ? company?.nif ?? "" : company?.cnpj ?? ""); }, [company?.id, company?.nif, company?.cnpj, currency]);
  const canEdit = isSuperAdmin || company?.created_by === user?.id || ["owner", "admin"].includes(company?.role ?? "");

  useEffect(() => { setCurrency(savedCurrency); }, [company?.id, savedCurrency]);

  const save = useMutation({
    mutationFn: async () => {
      if (!company?.id || !canEdit) throw new Error("Somente o dono ou administrador pode alterar a moeda.");
      if (!validCompanyDocument(document, currency)) throw new Error("O NIF deve ter 9 dígitos.");
      const { error } = await supabase.from("company").update({ currency, ...(currency === "EUR" ? { nif: document.replace(/\D/g, "") || null } : { cnpj: document || null }) }).eq("id", company.id).select("id,currency").single();
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["current-company"] }),
        qc.invalidateQueries({ queryKey: ["public-company"] }),
      ]);
      toast.success("País e documento da barbearia atualizados");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <section className="mt-6 border-t pt-6 space-y-3">
      <Label htmlFor="company-currency">País da barbearia</Label>
      <Select value={currency} onValueChange={(value) => setCurrency(resolveCurrency(value))} disabled={!canEdit || save.isPending}>
        <SelectTrigger id="company-currency" className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="BRL">Brasil</SelectItem>
          <SelectItem value="EUR">Portugal</SelectItem>
        </SelectContent>
      </Select>
      <Label htmlFor="company-document">{region.documentLabel}</Label>
      <Input id="company-document" value={document} onChange={e => setDocument(e.target.value)} disabled={!canEdit || save.isPending} inputMode="numeric" placeholder={currency === "EUR" ? "123456789" : "00.000.000/0001-00"} />
      <p className="text-sm text-muted-foreground">Telefone: {region.phonePlaceholder}. Moeda: {formatMoney(50, currency)}</p>
      <p className="text-xs text-muted-foreground">A troca mantém os valores cadastrados, sem conversão cambial, e não altera a assinatura KORTZO.</p>
      {canEdit && <Button onClick={() => save.mutate()} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar país"}
      </Button>}
    </section>
  );
}