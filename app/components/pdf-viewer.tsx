import { useResizeObserver, useThrottledEffect } from "@react-hookz/web";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { PDFDocumentProxy } from "pdfjs-dist";
import * as React from "react";
import { Document, Page, pdfjs } from "react-pdf";

// https://github.com/wojtekmaj/react-pdf/tree/main?tab=readme-ov-file#configure-pdfjs-worker
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
	"pdfjs-dist/legacy/build/pdf.worker.min.mjs",
	import.meta.url,
).toString();

interface DocumentViewport {
	height: number;
	width: number;
}

interface Props {
	url: string | undefined;
	scrollElementRef: React.RefObject<HTMLDivElement | null>;
}

export default function PDFViewer({ url, scrollElementRef }: Props) {
	const documentViewRef = React.useRef<HTMLDivElement>(null);
	const [calculatedDocumentWidth, setCalculatedDocumentWidth] = React.useState<
		number | undefined
	>();
	const [documentData, setDocumentData] = React.useState<
		PDFDocumentProxy | undefined
	>();
	const [viewports, setViewports] = React.useState<
		DocumentViewport[] | undefined
	>();

	const getPageHeight = React.useCallback(
		(index: number) => {
			const viewport = viewports?.[index];
			if (!viewport || !calculatedDocumentWidth) {
				return 0;
			}

			const ratio = calculatedDocumentWidth / viewport.width;

			return viewport.height * ratio;
		},
		[viewports, calculatedDocumentWidth],
	);

	const rowVirtualizer = useVirtualizer({
		enabled: calculatedDocumentWidth !== undefined,
		count: documentData?.numPages ?? 0,
		getScrollElement: () => scrollElementRef.current,
		estimateSize: getPageHeight,
	});

	const handleLoadSuccess = React.useCallback((pdf: PDFDocumentProxy) => {
		setDocumentData(pdf);
	}, []);

	useResizeObserver(
		documentViewRef,
		React.useCallback((entry: ResizeObserverEntry) => {
			setCalculatedDocumentWidth(entry.contentRect.width);
		}, []),
	);

	React.useEffect(() => {
		setViewports(undefined);

		if (!documentData) {
			return;
		}

		void (async () => {
			const numPages = documentData.numPages;

			const pageNumbers = Array.from({ length: numPages }).map(
				(_, index) => index + 1,
			);

			const viewports = await Promise.all(
				pageNumbers.map((pageNumber) =>
					documentData
						.getPage(pageNumber)
						.then((page) => page.getViewport({ scale: 1 })),
				),
			);

			setViewports(viewports);
		})();
	}, [documentData]);

	// Re-calculate page heights on viewport or document width change
	// but throttle it to avoid doing it too often while resizing
	useThrottledEffect(
		() => {
			rowVirtualizer.measure();
		},
		[calculatedDocumentWidth, rowVirtualizer, viewports],
		100,
	);

	return (
		<div
			className="react-pdf-container relative w-full bg-white"
			style={{
				height: `${rowVirtualizer.getTotalSize()}px`,
			}}
			ref={documentViewRef}
		>
			{calculatedDocumentWidth !== undefined && (
				<Document
					file={url}
					renderMode="canvas"
					// fixme: implement loading state for the whole document
					loading={<div>loading...</div>}
					onLoadSuccess={handleLoadSuccess}
				>
					{documentData &&
						viewports &&
						rowVirtualizer.getVirtualItems().map((virtualItem) => (
							<div
								className="absolute top-0 right-0 left-0 border-black-800 border-b"
								key={virtualItem.key}
								style={{
									height: `${virtualItem.size}px`,
									transform: `translateY(${virtualItem.start}px)`,
								}}
							>
								<Page
									pageIndex={virtualItem.index}
									renderAnnotationLayer={false}
									renderTextLayer={false}
									loading={
										// fixme: implement loading state for each page
										<div
											className="h-full w-full"
											style={{
												height: `${virtualItem.size}px`,
											}}
										/>
									}
									width={calculatedDocumentWidth}
								/>
							</div>
						))}
				</Document>
			)}
		</div>
	);
}
