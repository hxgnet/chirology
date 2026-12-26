(() => {
  "use strict";
  const button = document.getElementById("makeReading");
  const form = document.getElementById("palmCheck");
  const output = document.getElementById("readingResult");
  if (!button || !form || !output) return;

  const labels = {
    life:"生命线", head:"智慧线", heart:"感情线", fate:"命运线",
    sun:"太阳线", marriage:"婚姻线／关系线", extra:"辅助纹",
    transverse:"掌部横向褶纹", thenar:"拇指根部弧形褶纹",
    digital:"手指关节褶纹", mounts:"掌丘区域", quality:"观察条件"
  };
  const cache = new Map();
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  async function load(path) {
    if (!cache.has(path)) {
      cache.set(path, fetch(path).then(r => {
        if (!r.ok) throw new Error("资料文件读取失败："+path+"（"+r.status+"）");
        return r.json();
      }));
    }
    return cache.get(path);
  }
  const section = (title, body) =>
    '<section class="reading-part"><h4>'+esc(title)+'</h4>'+body+'</section>';
  const para = (label, value) => '<p><strong>'+esc(label)+'：</strong>'+esc(value)+'</p>';

  button.addEventListener("click", async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const selected = [];
    for (const key of Object.keys(labels)) {
      const values = [...form.querySelectorAll('input[name="'+key+'"]:checked')].map(x=>x.value);
      if (values.length) selected.push({key, title:labels[key], values});
    }
    const hand = form.querySelector('input[name="hand"]:checked')?.value || "未选择";
    if (!selected.length) {
      output.classList.add("show");
      output.innerHTML = "<h3>还没有选择观察特征</h3><p>请先选择你能确认的掌纹形态。看不清的项目可以留空，不需要勉强判断。</p>";
      output.scrollIntoView({behavior:"smooth",block:"nearest"});
      return;
    }
    output.classList.add("show");
    output.innerHTML = "<h3>正在整理资料</h3><p>正在读取你选择的分类资料……</p>";
    try {
      const [manifest, comboData, chineseHistory, cheiroHistory, daleHistory, symbolHistory] = await Promise.all([
        load("database/manifest.json"),
        load("database/combinations.json"),
        load("database/history/chinese-classics.json"),
        load("database/history/cheiro-1916.json"),
        load("database/history/dale-1895.json"),
        load("database/history/ancient-symbols.json")
      ]);
      const datasets = await Promise.all(selected.map(x=>load("database/"+x.key+".json")));
      const byKey = Object.fromEntries(selected.map((x,i)=>[x.key,datasets[i]]));
      const sourceMap = Object.fromEntries(manifest.sources.map(s=>[s.id,s]));
      let html = '<h3>掌纹观察资料报告</h3>';
      html += '<p><strong>观察手：</strong>'+esc(hand)+'　<strong>分类数：</strong>'+selected.length+'　<strong>特征数：</strong>'+selected.reduce((n,x)=>n+x.values.length,0)+'</p>';
      html += '<p class="hint">本报告将你勾选的外观事实与历史手相文献分开呈现。历史象征属于民俗文化观点，不是科学预测、人格测验或医学结论。</p>';

      for (const item of selected) {
        const data = byKey[item.key];
        html += '<section class="reading-part"><h4>'+esc(data.title)+' · '+item.values.length+' 项记录</h4>';
        html += para("位置与辨认",data.anatomical_or_visual_location);
        html += para("历史资料背景",data.history_context);
        html += para("流派差异",data.school_differences);
        html += para("现代形态背景",data.modern_context);
        html += '<h5>逐项特征说明</h5><ol>';
        for (const value of item.values) {
          const feature = data.features.find(f=>f.label===value);
          if (!feature) {
            html += '<li><strong>'+esc(value)+'</strong><p>该选项暂时没有独立条目。请先保留为观察记录，不用通用命运文案代替。</p></li>';
            continue;
          }
          html += '<li><strong>'+esc(feature.label)+'</strong>';
          html += '<p><strong>形态辨认：</strong>'+esc(feature.morphology)+'</p>';
          html += '<p><strong>传统文献语境：</strong>'+esc(feature.traditional_interpretation)+'</p>';
          html += '<p><strong>不同流派：</strong>'+esc(feature.school_comparison)+'</p>';
          html += '<p><strong>现实反思：</strong>'+esc(feature.reflection_prompt)+'</p>';
          html += '<p class="hint"><strong>确定度：</strong>'+esc(feature.certainty)+' <strong>边界：</strong>'+esc(feature.limits)+'</p></li>';
        }
        html += '</ol>';
        html += para("本类别的文化阅读方向",data.reflective_use);
        html += para("必须保留的边界",data.non_predictive_boundary);
        html += '</section>';
      }

      const chosenKeys = selected.map(x=>x.key);
      const matches = comboData.pairs.filter(pair=>pair.keys.every(k=>chosenKeys.includes(k)));
      if (matches.length) {
        let body = '<p>'+esc(comboData.note)+'</p>';
        for (const pair of matches) {
          body += '<h5>'+esc(pair.title)+'</h5>';
          body += para("历史并读方式",pair.history);
          body += para("辨认与比较",pair.compare);
          body += para("现实反思问题",pair.prompt);
        }
        html += section("跨类别组合阅读（"+matches.length+" 组）",body);
      }

      const historyDocs = [chineseHistory, cheiroHistory, daleHistory, symbolHistory];
      let historyBody = '<p>以下专题是历史文献摘要，不是对你个人命运的断语。古代中国掌中有文、敦煌相书、清代类书与近代西方掌线体系属于不同传统，不能强行合并成一套古法。</p>';
      for (const doc of historyDocs) {
        historyBody += '<h5>'+esc(doc.title)+'</h5>';
        if (doc.scope) historyBody += '<p>'+esc(doc.scope)+'</p>';
        if (doc.period) historyBody += para("年代与文献背景",doc.period);
        if (doc.author) historyBody += para("作者",doc.author);
        const chapters = doc.chapters || doc.sections || [];
        for (const chapter of chapters) {
          const heading = chapter.heading || chapter.name || chapter.chapter || chapter.topic || "专题";
          historyBody += '<h6>'+esc(heading)+'</h6>';
          for (const key of ["details","interpretive_note","interpretive_history","reading","critical","historical_content","modern_handling","recording_method"]) {
            if (chapter[key]) historyBody += para(key==="details"||key==="historical_content"?"历史记载":key==="reading"||key==="modern_handling"?"观察应用":key==="critical"?"史料辨析":key==="recording_method"?"记录方法":"解说",chapter[key]);
          }
          if (chapter.topics) historyBody += para("本章主题",chapter.topics.join("、"));
          if (chapter.historical_forms) historyBody += para("传统图形",chapter.historical_forms.join("；"));
        }
        if (doc.source) historyBody += '<p><a href="'+esc(doc.source)+'" target="_blank" rel="noopener noreferrer">查看该书原始资料</a></p>';
        if (doc.critical_note) historyBody += para("阅读提醒",doc.critical_note);
        if (doc.source_criticism) historyBody += para("史料辨析",doc.source_criticism.join("；"));
      }
      html += section("古代与近代手相文献详解",historyBody);

      let sourceIds = new Set();
      for (const data of datasets) for (const id of data.sources) sourceIds.add(id);
      if (matches.length) for (const id of comboData.sources) sourceIds.add(id);
      let sourceBody = '<ol>';
      for (const id of sourceIds) {
        const src = sourceMap[id];
        if (!src) continue;
        sourceBody += '<li><strong>'+esc(src.title)+'</strong> — '+esc(src.author)+'，'+esc(src.year)+'。';
        sourceBody += '<p>'+esc(src.role)+'</p><p class="hint">'+esc(src.warning)+'</p>';
        sourceBody += '<p><a href="'+esc(src.url)+'" target="_blank" rel="noopener noreferrer">查看原始资料</a></p></li>';
      }
      sourceBody += '</ol>';
      html += section("资料来源与版本说明",sourceBody);
      html += section("综合结语",
        '<p>你记录了 '+selected.reduce((n,x)=>n+x.values.length,0)+' 项外观特征，涉及 '+selected.map(x=>esc(x.title)).join("、")+'。请把“观察到什么”与“传统作者如何解释”分开保存；当不同书籍说法冲突时，保留差异比强行得出一个结论更准确。</p>'+
        '<p>掌纹不能决定你的寿命、健康、成绩、财富、职业、关系或未来。现实中的选择、练习、环境与支持，比任何掌纹解释更能影响生活。</p>');
      output.innerHTML = html;
      output.scrollIntoView({behavior:"smooth",block:"nearest"});
    } catch (error) {
      output.innerHTML = '<h3>资料暂时无法读取</h3><p>'+esc(error.message)+'</p><p>请确认网站部署已包含 database 文件夹，稍后重试。</p>';
    }
  }, true);
})();