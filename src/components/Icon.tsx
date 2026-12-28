const paths = {
  moon: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
  atlas:
    'M12 6C9 3 6 3 2 3v15q6 0 10 3 4-3 10-3V3c-4 0-7 0-10 3v15M5 7l4 1.5M5 11l4 1.5M19 7l-4 1.5M19 11l-4 1.5',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2',
  care: 'M20 3C18 6 5 2 5 13c0 8 15 10 15-10ZM3 21l11-11',
  jury: 'M2 4h20M4 4v12h16V4M12 16v5m-4 0 4-3 4 3M9 8v4l5-2z',
  sun: 'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  hail: 'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 1 7M7 17l-1 1m6-2-1 1m6 0-1 1m-6 3h.1m5 0h.1',
  zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M10 7v6m-3-3h6',
  close: 'M5 5l14 14M5 19 19 5',
  check: 'M5 12l5 5L20 7',
  book: 'M12 6C9 4 6 4 2 4v14q6 0 10 2 4-2 10-2V4c-4 0-7 0-10 2v14',
  folder: 'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM3 11h18',
  eye: 'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  heart: 'M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6z',
  bottle: 'M9 3h6v4H9zM9 7l-4 5v9h14v-9l-4-5M9 15h6m-3-3v6',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  down: 'M6 9l6 6 6-6',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
