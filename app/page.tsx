"use client";

import * as React from "react";
import dynamic from "next/dynamic";

const PDFViewer = dynamic(() => import("./components/pdf-viewer"), { ssr: false });

const url = "/pdf_test.pdf";

export default function Home() {
  const scrollElementRef = React.useRef<HTMLDivElement>(null);

  return (
    <div className="flex h-dvh flex-col items-center justify-center bg-blue-300">
      <div className="w-250 max-w-full mx-auto p-4">
        PDF Viewer Demo
      </div>

      <div
        className="h-full w-250 max-w-full mx-auto overflow-auto bg-white"
        ref={scrollElementRef}
      >
        <PDFViewer
          url={url}
          scrollElementRef={scrollElementRef}
        />
      </div>
    </div>
  );
}
