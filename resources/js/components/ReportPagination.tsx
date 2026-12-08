import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type PageLink = { url: string | null; label: string; active: boolean };

export function ReportPagination({
    links,
    from,
    to,
    total,
    noun,
}: {
    links: PageLink[];
    from: number | null;
    to: number | null;
    total: number;
    noun: string;
}) {
    if (total === 0) return null;

    return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <p className="text-sm text-ink-soft">
                Showing {from}–{to} of {total} {noun}
            </p>
            {links.length > 3 && (
                <nav
                    aria-label="Pagination"
                    className="flex flex-wrap items-center gap-1.5"
                >
                    {links.map((link, index) => {
                        const isPrevious = index === 0;
                        const isNext = index === links.length - 1;

                        return (
                            <Link
                                key={`${link.label}-${index}`}
                                href={link.url || '#'}
                                preserveScroll
                                aria-current={link.active ? 'page' : undefined}
                                className={`inline-flex size-9 items-center justify-center rounded-full text-sm ${
                                    link.active
                                        ? 'bg-ink text-white'
                                        : 'bg-white text-ink ring-1 ring-line hover:bg-foam'
                                } ${!link.url ? 'pointer-events-none opacity-40' : ''}`}
                            >
                                {isPrevious ? (
                                    <ChevronLeft className="size-4" />
                                ) : isNext ? (
                                    <ChevronRight className="size-4" />
                                ) : (
                                    <span
                                        dangerouslySetInnerHTML={{
                                            __html: link.label,
                                        }}
                                    />
                                )}
                            </Link>
                        );
                    })}
                </nav>
            )}
        </div>
    );
}
