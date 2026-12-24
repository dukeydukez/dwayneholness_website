/** Articles per /writing page. Shared by the server page and the client list. */
export const PAGE_SIZE = 5;

/** The URL of /writing page `n`. Page 1 is plain /writing so it keeps one canonical address. */
export const writingPageHref = (n: number) => (n <= 1 ? "/writing" : `/writing?page=${n}`);
