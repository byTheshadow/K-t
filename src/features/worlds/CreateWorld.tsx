import { SvgIcon } from '../../components/SvgIcon';

export function CreateWorld({ onCancel }: { onCancel: () => void }) {
  return <main className="form-page"><button className="text-back" onClick={onCancel}><SvgIcon name="back" />返回世界大厅</button>
    <span className="eyebrow">WORLD CREATION</span><h1>创建世界<br /><em>流程待定</em></h1>
    <section className="creation-undecided"><p>世界创建方式和具体步骤还没有确定。</p><p>我们先一起把流程讨论清楚，再开始填写和生成。</p></section>
  </main>;
}
