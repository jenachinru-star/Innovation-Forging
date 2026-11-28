import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  TextRun,
  WidthType,
} from 'docx';

function cellParagraph(text) {
  return new Paragraph({ children: [new TextRun({ text: String(text ?? '') })] });
}

export async function buildDocxBlob(model) {
  const children = [];

  for (const section of model.sections) {
    if (section.type === 'heading') {
      children.push(
        new Paragraph({
          text: section.text,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        })
      );
    } else if (section.type === 'paragraph') {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: section.text })],
          spacing: { after: 80 },
        })
      );
    } else if (section.type === 'table') {
      const rows = [
        new TableRow({
          children: section.headers.map(
            (header) =>
              new TableCell({
                children: [cellParagraph(header)],
                shading: { fill: 'F3EAD9' },
              })
          ),
        }),
        ...section.rows.map(
          (row) =>
            new TableRow({
              children: section.headers.map(
                (header) =>
                  new TableCell({
                    children: [cellParagraph(row[header])],
                  })
              ),
            })
        ),
      ];
      children.push(
        new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({ text: model.title, heading: HeadingLevel.TITLE }),
          ...children,
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}
