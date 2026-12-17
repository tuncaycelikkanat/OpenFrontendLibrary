"use client";
import React from "react";
import { motion } from "motion/react";


export const TestimonialsColumn = (props: {
  className?: string;
  testimonials: typeof testimonials;
  duration?: number;
}) => {
  return (
    <div className={props.className}>
      <motion.div
        animate={{
          translateY: "-50%",
        }}
        transition={{
          duration: props.duration || 10,
          repeat: Infinity,
          ease: "linear",
          repeatType: "loop",
        }}
        className="flex flex-col gap-6 pb-6 bg-background"
      >
        {[
          ...new Array(2).fill(0).map((_, index) => (
            <React.Fragment key={index}>
              {props.testimonials.map(({ text, image, name, role }, i) => (
                <div className="p-10 rounded-3xl border shadow-lg shadow-primary/10 max-w-xs w-full" key={i}>
                  <div>{text}</div>
                  <div className="flex items-center gap-2 mt-5">
                    <img
                      width={40}
                      height={40}
                      src={image}
                      alt={name}
                      className="h-10 w-10 rounded-full"
                    />
                    <div className="flex flex-col">
                      <div className="font-medium tracking-tight leading-5">{name}</div>
                      <div className="leading-5 opacity-60 tracking-tight">{role}</div>
                    </div>
                  </div>
                </div>
              ))}
            </React.Fragment>
          )),
        ]}
      </motion.div>
    </div>
  );
};

;

const DEMO_TESTIMONIALS = [
  { text: "This UI library cut our frontend build time in half.", image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&fit=crop", name: "Elena Vance", role: "Product Designer" },
  { text: "Clean code, zero lock-in, and smooth animations out of the box.", image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&fit=crop", name: "Marcus Chen", role: "Frontend Lead" },
  { text: "Our design team loves the attention to detail in every interaction.", image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&fit=crop", name: "Sofia Patel", role: "Design Engineer" },
];

export default function TestimonialsColumns1Preview() {
  return (
    <div className="h-[420px] overflow-hidden flex justify-center">
      <TestimonialsColumn testimonials={DEMO_TESTIMONIALS} duration={14} />
    </div>
  );
}
