// Optional local OCR for Windows. Read a single document from memory.
// Resolve WinRT types at runtime so no Windows SDK or NuGet packages are required.
using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;

class ReadIdentity {
    static Type Win(string name) {
        return Type.GetType(name+", Windows, ContentType=WindowsRuntime",true);
    }
    static object Invoke(object obj, string method, params object[] args) {
        Type type = obj as Type ?? obj.GetType();
        var info = type.GetMethods().First(m=>m.Name==method && m.GetParameters().Length==args.Length);
        return info.Invoke(obj is Type ? null : obj, args);
    }
    static object Get(object obj,string key) {
        return obj.GetType().GetProperty(key).GetValue(obj);
    }
    static object Finish(object operation,string result) {
        var method=typeof(WindowsRuntimeSystemExtensions).GetMethods().First(m=>m.Name=="AsTask" && m.GetParameters().Length==1 &&
          m.GetParameters()[0].ParameterType.Name==(result==null ? "IAsyncAction" : "IAsyncOperation`1"));
        if(result!=null) method=method.MakeGenericMethod(Win(result));
        var task=(Task)method.Invoke(null,new object[]{operation});
        task.GetAwaiter().GetResult();
        return result==null?null:Get(task,"Result");
    }
    static void Recognize(object engine, object stream) {
        const string decoderName="Windows.Graphics.Imaging.BitmapDecoder";
        var decoder=Finish(Invoke(Win(decoderName),"CreateAsync",stream),decoderName);
        uint w=(uint)Get(decoder,"PixelWidth"), h=(uint)Get(decoder,"PixelHeight");
        if((long)w*h>32000000)throw new InvalidDataException();
        var format=Enum.Parse(Win("Windows.Graphics.Imaging.BitmapPixelFormat"),"Bgra8");
        var alpha=Enum.Parse(Win("Windows.Graphics.Imaging.BitmapAlphaMode"),"Premultiplied");
        var image=Finish(Invoke(decoder,"GetSoftwareBitmapAsync",format,alpha),"Windows.Graphics.Imaging.SoftwareBitmap");
        using((IDisposable)image){
          var result=Finish(Invoke(engine,"RecognizeAsync",image),"Windows.Media.Ocr.OcrResult");
          Console.WriteLine((string)Get(result,"Text"));
        }
    }
    static void Run(bool isPdf) {
        var engine=Invoke(Win("Windows.Media.Ocr.OcrEngine"),"TryCreateFromUserProfileLanguages");
        using(var input=new MemoryStream()){
          Console.OpenStandardInput().CopyTo(input);
          input.Position=0;
          var stream=Invoke(typeof(System.IO.WindowsRuntimeStreamExtensions),"AsRandomAccessStream",input);
          if(!isPdf){ Recognize(engine,stream);return; }
          const string pdf="Windows.Data.Pdf.PdfDocument";
          var doc=Finish(Invoke(Win(pdf),"LoadFromStreamAsync",stream),pdf);
          for(uint i=0;i<Math.Min(2U,(uint)Get(doc,"PageCount"));i++){
            var page=Invoke(doc,"GetPage",i);
            var output=Activator.CreateInstance(Win("Windows.Storage.Streams.InMemoryRandomAccessStream"));
            using((IDisposable)page)
            using((IDisposable)output){
              var options=Activator.CreateInstance(Win("Windows.Data.Pdf.PdfPageRenderOptions"));
              var size=Get(page,"Size");
              double w=Convert.ToDouble(Get(size,"Width")),h=Convert.ToDouble(Get(size,"Height"));
              double scale=1900.0/Math.Max(w,h);
              options.GetType().GetProperty("DestinationWidth").SetValue(options,(uint)(w*scale));
              options.GetType().GetProperty("DestinationHeight").SetValue(options,(uint)(h*scale));
              Finish(Invoke(page,"RenderToStreamAsync",output,options),null);
              Invoke(output,"Seek",0UL);
              Recognize(engine,output);
            }
          }
        }
    }
    static int Main(string[] args) {
        Console.OutputEncoding=new UTF8Encoding(false);
        try {Run(args[0]=="pdf");return 0;}
        catch(Exception){return 1;}
    }
}
