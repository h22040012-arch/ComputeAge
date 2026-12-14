using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

// Build-time vector art. Each ICO entry is rasterized at its target size.
internal static class GameIcon
{
    static byte[] Draw(int size)
    {
        using (var canvas = new Bitmap(size, size, PixelFormat.Format32bppArgb))
        using (var graphics = Graphics.FromImage(canvas))
        using (var shape = new GraphicsPath())
        using (var data = new MemoryStream())
        {
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            graphics.ScaleTransform(size / 256f, size / 256f);
            shape.AddArc(4, 4, 92, 92, 180, 90);
            shape.AddArc(160, 4, 92, 92, 270, 90);
            shape.AddArc(160, 160, 92, 92, 0, 90);
            shape.AddArc(4, 160, 92, 92, 90, 90);
            shape.CloseFigure();
            using (var bg = new SolidBrush(Color.FromArgb(6, 16, 18)))
                graphics.FillPath(bg, shape);
            Layer(graphics, -8, 82, 0x16B897);
            Layer(graphics, 0, 41, 0x38E1AD);
            Layer(graphics, 8, 0, 0x84FFCB);
            canvas.Save(data, ImageFormat.Png);
            return data.ToArray();
        }
    }

    static void Layer(Graphics g, int dx, int dy, int rgb)
    {
        var p = new[] { new Point(37+dx, 85+dy), new Point(117+dx, 36+dy),
                        new Point(219+dx, 75+dy), new Point(139+dx, 124+dy) };
        using (var pen = new Pen(Color.FromArgb(6, 16, 18), 19))
        using (var brush = new SolidBrush(Color.FromArgb(unchecked((int)0xff000000) | rgb)))
        {
            pen.LineJoin = LineJoin.Round;
            g.DrawPolygon(pen, p);
            g.FillPolygon(brush, p);
        }
    }

    static void Main()
    {
        int[] sizes = {16, 20, 24, 32, 40, 48, 64, 96, 128, 256};
        byte[][] images = Array.ConvertAll(sizes, new Converter<int, byte[]>(Draw));
        int offset = 6 + 16 * sizes.Length;
        using (var f = new BinaryWriter(File.Create("ComputeAge.ico")))
        {
            f.Write((ushort)0);
            f.Write((ushort)1);
            f.Write((ushort)sizes.Length);
            for (int i = 0; i < sizes.Length; i++)
            {
                f.Write((byte)(sizes[i] % 256));
                f.Write((byte)(sizes[i] % 256));
                f.Write((ushort)0);
                f.Write((ushort)1);
                f.Write((ushort)32);
                f.Write(images[i].Length);
                f.Write(offset);
                offset += images[i].Length;
            }
            foreach (byte[] image in images) f.Write(image);
        }
    }
}
