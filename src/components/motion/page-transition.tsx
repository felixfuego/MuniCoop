"use client";

import { usePathname } from "next/navigation";
import { motion } from "framer-motion";

/**
 * Solo anima la entrada. Con animación de salida, Next ya entrega la página
 * nueva mientras sale la anterior: se montaba dos veces y se borraba lo que se
 * hubiera escrito en ese instante.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
