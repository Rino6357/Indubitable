import Link from 'next/link';
import { getSortedPostsData } from '@/lib/posts';

const FAVORITE_POEM_SLUGS = [
  'Poem-36',
  'Poem-16',
  'Poem-20',
  'The-firecracker',
];

export default function Poems() {
  const allPostsData = getSortedPostsData();
  const poems = allPostsData.filter(post => post.category === 'poem');
  const poemsBySlug = new Map(poems.map(poem => [poem.slug, poem]));
  const favoritePoems = FAVORITE_POEM_SLUGS
    .map(slug => poemsBySlug.get(slug))
    .filter((poem): poem is NonNullable<typeof poem> => Boolean(poem));

  return (
    <div className="space-y-8">
      <section className="pixel-box p-4">
        <h1 className="text-3xl font-bold uppercase">Poems</h1>
        <p className="max-w-2xl">
          A collection of poems.
        </p>
      </section>

      {favoritePoems.length > 0 && (
        <section className="pixel-box p-4 space-y-3">
          <h2 className="text-xl font-bold uppercase">Favorite Poems</h2>
          <ol className="space-y-2">
            {favoritePoems.map(({ slug, date, title }, index) => (
              <li key={slug}>
                <Link href={`/writing/poems/${slug}`} className="block hover:bg-foreground hover:text-background px-1 text-sm">
                  {index + 1}. {date} - {title}.txt
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="pixel-box p-4 space-y-3">
        <h2 className="text-xl font-bold uppercase">All Poems</h2>
        <ul className="space-y-2">
          {poems.map(({ slug, date, title }) => (
            <li key={slug}>
              <Link href={`/writing/poems/${slug}`} className="block hover:bg-foreground hover:text-background px-1 text-sm">
                {date} - {title}.txt
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="pt-8 border-t border-foreground">
        <Link href="/writing" className="text-sm font-bold hover:bg-foreground hover:text-background px-1">
          [ BACK TO WRITING ]
        </Link>
      </div>
    </div>
  );
}
