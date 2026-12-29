export function letterCount(n: number) {
  const last = n % 10,
    teens = n % 100 >= 11 && n % 100 <= 14
  return n + ' ' + (teens ? 'букв' : last === 1 ? 'буква' : last >= 2 && last <= 4 ? 'буквы' : 'букв')
}
