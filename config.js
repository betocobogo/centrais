/* Configuração da Central de Aprovação (GitHub Pages + Supabase).
   Cole aqui os dois valores do seu projeto no Supabase: Project Settings → API.
   A chave "anon public" pode ficar pública: quem protege os dados são as regras do banco (1-estrutura.sql). */
window.CENTRAL_CONFIG = {
  supabaseUrl: "https://axakrpgmvsfluzumfqfq.supabase.co",        // ex.: https://abcdefghijk.supabase.co
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF4YWtycGdtdnNmbHV6dW1mcWZxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNTEwODIsImV4cCI6MjExMTcyNzA4Mn0.nJvuzb0dcuRvDVDqI7ScrLU1pPWjIRelspbBJM0nkxQ",  // começa com eyJ...
  bucket: "midia"
};
