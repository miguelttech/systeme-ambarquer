"use client";
/** Bouton d'envoi de formulaire qui demande confirmation avant une action définitive. */
export function BoutonConfirmer({ message, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button
      {...props}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    />
  );
}
