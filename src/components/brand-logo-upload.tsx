import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function BrandLogoUpload({
  companyId,
  value,
  onChange,
}: {
  companyId?: string | null;
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file?: File) => {
    if (!file || !companyId) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      return toast.error("Escolha uma imagem PNG, JPG ou WebP");
    }
    if (file.size > 5 * 1024 * 1024) return toast.error("A imagem precisa ter no máximo 5 MB");
    setUploading(true);
    try {
      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, "") || "png";
      const path = `${companyId}/logo-${Date.now()}.${extension}`;
      const { error } = await supabase.storage.from("brand-assets").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("brand-assets").getPublicUrl(path);
      onChange(data.publicUrl);
      toast.success("Logo enviado");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Falha ao enviar o logo");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="w-24 h-24 rounded-2xl border bg-white overflow-hidden flex items-center justify-center shrink-0">
        {value ? (
          <img src={value} alt="Logo da barbearia" className="w-full h-full object-contain" />
        ) : (
          <ImagePlus className="w-8 h-8 text-muted-foreground" />
        )}
      </div>
      <div className="space-y-2">
        <div>
          <p className="text-sm font-medium">Logo da barbearia</p>
          <p className="text-xs text-muted-foreground">
            PNG, JPG ou WebP · até 5 MB. Prefira uma imagem quadrada.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => upload(event.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!companyId || uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <ImagePlus className="w-4 h-4 mr-2" />
            )}{" "}
            {value ? "Trocar imagem" : "Enviar imagem"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-rose-700"
              onClick={() => onChange("")}
            >
              <Trash2 className="w-4 h-4 mr-2" /> Remover
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
