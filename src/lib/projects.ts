import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';

const projectsDirectory = path.join(process.cwd(), 'content/projects');
export const BASE_PATH = '/Indubitable';

export interface ProjectGalleryItem {
  src: string;
  caption: string;
  fullWidth?: boolean;
}

export interface ProjectData {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  date: string;
  status?: string;
  repo?: string;
  schematicPdf?: string;
  galleryTitle?: string;
  gallery?: ProjectGalleryItem[];
  contentHtml?: string;
}

function withBasePath(assetPath: string): string {
  if (!assetPath.startsWith('/') || assetPath.startsWith(`${BASE_PATH}/`)) {
    return assetPath;
  }
  return `${BASE_PATH}${assetPath}`;
}

export function getAllProjectSlugs() {
  if (!fs.existsSync(projectsDirectory)) {
    return [];
  }
  const fileNames = fs.readdirSync(projectsDirectory).filter((fileName) => fileName.endsWith('.md'));
  return fileNames.map((fileName) => {
    return {
      params: {
        slug: fileName.replace(/\.md$/, ''),
      },
    };
  });
}

export function getSortedProjectsData(): ProjectData[] {
  if (!fs.existsSync(projectsDirectory)) {
    return [];
  }
  const fileNames = fs.readdirSync(projectsDirectory).filter((fileName) => fileName.endsWith('.md'));
  const allProjectsData = fileNames.map((fileName) => {
    const slug = fileName.replace(/\.md$/, '');
    const filePath = path.join(projectsDirectory, fileName);
    const fileContents = fs.readFileSync(filePath, 'utf8');
    const matterResult = matter(fileContents);

    return {
      slug,
      ...(matterResult.data as Omit<ProjectData, 'slug' | 'contentHtml'>),
    };
  });

  return allProjectsData.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export async function getProjectData(slug: string): Promise<ProjectData> {
  const fullPath = path.join(projectsDirectory, `${slug}.md`);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Project with slug "${slug}" not found`);
  }

  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const matterResult = matter(fileContents);
  const data = matterResult.data as Omit<ProjectData, 'slug' | 'contentHtml'>;

  const processedContent = await remark()
    .use(html)
    .process(matterResult.content);
  const contentHtml = processedContent
    .toString()
    .replace(/src="\/(?!Indubitable\/)/g, `src="${BASE_PATH}/`);

  return {
    slug,
    ...data,
    schematicPdf: data.schematicPdf ? withBasePath(data.schematicPdf) : undefined,
    gallery: data.gallery?.map((item) => ({
      ...item,
      src: withBasePath(item.src),
    })),
    contentHtml,
  };
}
